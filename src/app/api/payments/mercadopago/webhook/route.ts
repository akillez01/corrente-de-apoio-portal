import { NextResponse } from "next/server";
import { FieldValue } from "firebase-admin/firestore";
import { getAdminDb } from "@/lib/firebase/admin";
import {
  getPayment,
  isValidWebhookSignature,
  MercadoPagoNotConfiguredError,
  type MercadoPagoPayment,
} from "@/lib/payments/mercadoPago";

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const PAYMENT_STATUSES = new Set([
  "pending",
  "approved",
  "authorized",
  "in_process",
  "in_mediation",
  "rejected",
  "cancelled",
  "refunded",
  "charged_back",
]);

async function recordPayment(payment: MercadoPagoPayment) {
  const donationId = payment.external_reference ?? "";
  if (
    !UUID_PATTERN.test(donationId) ||
    !Number.isFinite(payment.transaction_amount) ||
    payment.currency_id !== "BRL" ||
    payment.payment_method_id !== "pix" ||
    !PAYMENT_STATUSES.has(payment.status)
  ) {
    throw new Error("Pagamento recebido com dados incompatíveis.");
  }

  const db = getAdminDb();
  const donationRef = db.collection("donations").doc(donationId);
  const auditRef = db.collection("audit_log").doc();
  const now = new Date().toISOString();

  await db.runTransaction(async (tx) => {
    const donationSnap = await tx.get(donationRef);
    if (!donationSnap.exists) throw new Error("Doação não encontrada.");

    const donation = donationSnap.data()!;
    if (
      donation.provider !== "mercado_pago" ||
      donation.valor !== payment.transaction_amount ||
      (donation.providerPaymentId && donation.providerPaymentId !== String(payment.id))
    ) {
      throw new Error("Pagamento não corresponde à doação registrada.");
    }

    const campaign = db.collection("campaigns").doc(String(donation.campaignId));
    const campaignSnap = await tx.get(campaign);
    if (!campaignSnap.exists) throw new Error("Campanha da doação não encontrada.");

    const oldApproved = donation.status === "approved";
    const newApproved = payment.status === "approved";
    if (oldApproved !== newApproved) {
      tx.update(campaign, {
        arrecadado: FieldValue.increment(newApproved ? payment.transaction_amount : -payment.transaction_amount),
        doacoesCount: FieldValue.increment(newApproved ? 1 : -1),
        atualizadoEm: now,
      });
    }

    tx.update(donationRef, {
      status: payment.status,
      statusDetail: payment.status_detail ?? null,
      providerPaymentId: String(payment.id),
      externalId: String(payment.id),
      feeAmount: (payment.fee_details ?? []).reduce((total, fee) => total + (fee.amount ?? 0), 0),
      netAmount: payment.transaction_details?.net_received_amount ?? null,
      aprovadoEm: payment.date_approved ?? null,
      atualizadoEm: now,
    });

    if (donation.status !== payment.status) {
      tx.create(auditRef, {
        tipo: "doacao_pix_status_atualizado",
        ator: "Mercado Pago",
        alvo: donationId,
        detalhes: {
          campaignId: donation.campaignId,
          providerPaymentId: String(payment.id),
          statusAnterior: donation.status ?? "pending",
          status: payment.status,
          valor: payment.transaction_amount,
        },
        timestamp: now,
      });
    }
  });
}

export async function POST(req: Request) {
  const url = new URL(req.url);
  const dataId = url.searchParams.get("data.id") ?? url.searchParams.get("id");
  const body: unknown = await req.json().catch(() => null);
  const type =
    typeof body === "object" && body !== null && "type" in body && typeof body.type === "string"
      ? body.type
      : url.searchParams.get("type") ?? url.searchParams.get("topic");

  if (type !== "payment") return NextResponse.json({ ok: true });
  if (!dataId || !/^\d{1,20}$/.test(dataId)) {
    return NextResponse.json({ error: "Notificação inválida." }, { status: 400 });
  }

  try {
    const valid = isValidWebhookSignature({
      signature: req.headers.get("x-signature"),
      requestId: req.headers.get("x-request-id"),
      dataId,
    });
    if (!valid) return NextResponse.json({ error: "Assinatura inválida." }, { status: 401 });

    const payment = await getPayment(dataId);
    if (String(payment.id) !== dataId) {
      return NextResponse.json({ error: "Identificador de pagamento incompatível." }, { status: 400 });
    }
    await recordPayment(payment);
    return NextResponse.json({ ok: true });
  } catch (error) {
    if (error instanceof MercadoPagoNotConfiguredError) {
      return NextResponse.json({ error: "Webhook sandbox não configurado." }, { status: 503 });
    }
    console.error("Falha ao processar webhook do Mercado Pago.", error);
    return NextResponse.json({ error: "Não foi possível processar a notificação." }, { status: 500 });
  }
}
