import { NextResponse } from "next/server";
import { getAdminDb } from "@/lib/firebase/admin";
import {
  assertMercadoPagoSandboxConfigured,
  createPixPayment,
  MercadoPagoNotConfiguredError,
  type MercadoPagoPayment,
} from "@/lib/payments/mercadoPago";

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function paymentDetails(payment: MercadoPagoPayment) {
  const transactionData = payment.point_of_interaction?.transaction_data;
  if (!transactionData?.qr_code || !transactionData.qr_code_base64) return null;

  return {
    qrCode: transactionData.qr_code,
    qrCodeBase64: transactionData.qr_code_base64,
    ticketUrl: transactionData.ticket_url ?? null,
  };
}

function respondPayment(donationId: string, details: ReturnType<typeof paymentDetails>) {
  if (!details) {
    return NextResponse.json(
      { error: "O Mercado Pago não retornou os dados do Pix. Tente novamente." },
      { status: 502 },
    );
  }

  return NextResponse.json(
    { donationId, ...details },
    { headers: { "Cache-Control": "no-store" } },
  );
}

export async function POST(req: Request) {
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Corpo da solicitação inválido." }, { status: 400 });
  }

  if (typeof body !== "object" || body === null) {
    return NextResponse.json({ error: "Parâmetros inválidos." }, { status: 400 });
  }

  const input = body as Record<string, unknown>;
  const campaignId = typeof input.campaignId === "string" ? input.campaignId : "";
  const donationId = typeof input.donationId === "string" ? input.donationId : "";
  const email = typeof input.email === "string" ? input.email.trim().toLowerCase() : "";
  const amount = input.amount;

  if (
    !campaignId ||
    campaignId.length > 128 ||
    !UUID_PATTERN.test(donationId) ||
    !EMAIL_PATTERN.test(email) ||
    email.length > 254 ||
    typeof amount !== "number" ||
    !Number.isFinite(amount) ||
    amount < 1 ||
    amount > 1_000_000 ||
    Math.abs(amount * 100 - Math.round(amount * 100)) > 1e-8
  ) {
    return NextResponse.json({ error: "Informe campanha, e-mail e valor válidos." }, { status: 400 });
  }

  try {
    assertMercadoPagoSandboxConfigured();
    const db = getAdminDb();
    const donationRef = db.collection("donations").doc(donationId);
    const campaignRef = db.collection("campaigns").doc(campaignId);
    const now = new Date().toISOString();
    const result = await db.runTransaction(async (tx) => {
      const [donationSnap, campaignSnap] = await Promise.all([
        tx.get(donationRef),
        tx.get(campaignRef),
      ]);

      if (!campaignSnap.exists) return { error: "CAMPAIGN_NOT_FOUND" as const };
      if (campaignSnap.get("status") !== "publicado") return { error: "CAMPAIGN_NOT_OPEN" as const };

      if (donationSnap.exists) {
        const donation = donationSnap.data()!;
        if (donation.campaignId !== campaignId || donation.valor !== amount) {
          return { error: "IDEMPOTENCY_CONFLICT" as const };
        }
        return {
          existingStatus: donation.status as string,
          paymentId: donation.providerPaymentId as string | undefined,
          qrCode: donation.pixQrCode as string | undefined,
          qrCodeBase64: donation.pixQrCodeBase64 as string | undefined,
          ticketUrl: donation.pixTicketUrl as string | undefined,
        };
      }

      tx.create(donationRef, {
        campaignId,
        valor: amount,
        moeda: "BRL",
        metodo: "pix",
        status: "creating",
        anonimo: true,
        externalId: donationId,
        provider: "mercado_pago",
        criadoEm: now,
      });

      return { existingStatus: null };
    });

    if ("error" in result) {
      if (result.error === "CAMPAIGN_NOT_FOUND") {
        return NextResponse.json({ error: "Campanha não encontrada." }, { status: 404 });
      }
      if (result.error === "CAMPAIGN_NOT_OPEN") {
        return NextResponse.json({ error: "Esta campanha não está aceitando doações." }, { status: 409 });
      }
      return NextResponse.json({ error: "Este identificador já foi usado com outros dados." }, { status: 409 });
    }

    if (result.existingStatus === "pending" && result.qrCode && result.qrCodeBase64) {
      return respondPayment(donationId, {
        qrCode: result.qrCode,
        qrCodeBase64: result.qrCodeBase64,
        ticketUrl: result.ticketUrl ?? null,
      });
    }
    if (result.existingStatus === "approved") {
      return NextResponse.json(
        { donationId, status: "approved" },
        { headers: { "Cache-Control": "no-store" } },
      );
    }
    if (result.existingStatus && result.existingStatus !== "creating") {
      return NextResponse.json({ error: "Esta intenção de pagamento já foi processada." }, { status: 409 });
    }

    const payment = await createPixPayment({
      amount,
      campaignId,
      donationId,
      email,
    });
    const details = paymentDetails(payment);
    if (!details) {
      return respondPayment(donationId, details);
    }

    await db.runTransaction(async (tx) => {
      const current = await tx.get(donationRef);
      if (!current.exists) throw new Error("Doação removida durante a criação do pagamento.");
      const auditRef = db.collection("audit_log").doc();
      tx.update(donationRef, {
        status: current.get("status") === "creating" ? "pending" : current.get("status"),
        providerPaymentId: String(payment.id),
        pixQrCode: details.qrCode,
        pixQrCodeBase64: details.qrCodeBase64,
        pixTicketUrl: details.ticketUrl,
        statusDetail: payment.status_detail ?? null,
        atualizadoEm: new Date().toISOString(),
      });
      if (current.get("status") === "creating") {
        tx.create(auditRef, {
          tipo: "doacao_pix_pendente",
          ator: "Mercado Pago",
          alvo: donationId,
          detalhes: { campaignId, providerPaymentId: String(payment.id), valor: amount },
          timestamp: new Date().toISOString(),
        });
      }
    });

    return respondPayment(donationId, details);
  } catch (error) {
    if (error instanceof MercadoPagoNotConfiguredError) {
      return NextResponse.json(
        { error: "O pagamento Pix está em configuração. Tente novamente mais tarde." },
        { status: 503 },
      );
    }
    console.error("Falha ao criar pagamento Pix no Mercado Pago.", error);
    return NextResponse.json({ error: "Não foi possível iniciar o pagamento Pix." }, { status: 502 });
  }
}

export async function GET(req: Request) {
  try {
    assertMercadoPagoSandboxConfigured();
    const donationId = new URL(req.url).searchParams.get("id") ?? "";
    if (!UUID_PATTERN.test(donationId)) {
      return NextResponse.json({ error: "Identificador de pagamento inválido." }, { status: 400 });
    }

    const snapshot = await getAdminDb().collection("donations").doc(donationId).get();
    if (!snapshot.exists) {
      return NextResponse.json({ error: "Pagamento não encontrado." }, { status: 404 });
    }

    return NextResponse.json(
      { status: snapshot.get("status") ?? "pending" },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (error) {
    if (error instanceof MercadoPagoNotConfiguredError) {
      return NextResponse.json(
        { error: "O pagamento Pix está em configuração. Tente novamente mais tarde." },
        { status: 503 },
      );
    }
    console.error("Falha ao consultar pagamento Pix.", error);
    return NextResponse.json({ error: "Não foi possível consultar o pagamento Pix." }, { status: 500 });
  }
}
