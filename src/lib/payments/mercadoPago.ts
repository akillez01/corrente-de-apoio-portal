import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";

const API_URL = "https://api.mercadopago.com";

export class MercadoPagoNotConfiguredError extends Error {
  constructor() {
    super("Mercado Pago sandbox não está configurado.");
    this.name = "MercadoPagoNotConfiguredError";
  }
}

export interface MercadoPagoPayment {
  id: number;
  status: string;
  status_detail?: string | null;
  transaction_amount: number;
  currency_id: string;
  payment_method_id: string;
  external_reference?: string | null;
  date_approved?: string | null;
  transaction_details?: {
    net_received_amount?: number;
  };
  fee_details?: Array<{ amount?: number }>;
  point_of_interaction?: {
    transaction_data?: {
      qr_code?: string;
      qr_code_base64?: string;
      ticket_url?: string;
    };
  };
}

function getConfig() {
  const accessToken = process.env.MERCADO_PAGO_ACCESS_TOKEN;
  const webhookSecret = process.env.MERCADO_PAGO_WEBHOOK_SECRET;
  const webhookUrl = process.env.MERCADO_PAGO_WEBHOOK_URL;

  if (
    process.env.NODE_ENV === "production" ||
    !process.env.FIRESTORE_EMULATOR_HOST ||
    process.env.MERCADO_PAGO_MODE !== "sandbox" ||
    !accessToken?.startsWith("TEST-") ||
    !webhookSecret ||
    !webhookUrl
  ) {
    throw new MercadoPagoNotConfiguredError();
  }

  let parsedWebhookUrl: URL;
  try {
    parsedWebhookUrl = new URL(webhookUrl);
  } catch {
    throw new MercadoPagoNotConfiguredError();
  }

  if (
    parsedWebhookUrl.protocol !== "https:" ||
    parsedWebhookUrl.pathname !== "/api/payments/mercadopago/webhook" ||
    parsedWebhookUrl.hostname === "daimesolidariedade.org" ||
    parsedWebhookUrl.hostname.endsWith(".daimesolidariedade.org")
  ) {
    throw new MercadoPagoNotConfiguredError();
  }

  return { accessToken, webhookSecret, webhookUrl: parsedWebhookUrl.toString() };
}

export function assertMercadoPagoSandboxConfigured(): void {
  getConfig();
}

async function requestPayment<T>(path: string, init?: RequestInit): Promise<T> {
  const { accessToken } = getConfig();
  const response = await fetch(`${API_URL}${path}`, {
    ...init,
    cache: "no-store",
    headers: {
      Authorization: `Bearer ${accessToken}`,
      ...(init?.headers ?? {}),
    },
  });

  if (!response.ok) {
    throw new Error(`Mercado Pago retornou HTTP ${response.status}.`);
  }

  return (await response.json()) as T;
}

export async function createPixPayment(input: {
  amount: number;
  campaignId: string;
  donationId: string;
  email: string;
}): Promise<MercadoPagoPayment> {
  const { webhookUrl } = getConfig();

  return requestPayment<MercadoPagoPayment>("/v1/payments", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "X-Idempotency-Key": input.donationId,
    },
    body: JSON.stringify({
      transaction_amount: input.amount,
      description: `Doação para campanha ${input.campaignId}`,
      payment_method_id: "pix",
      external_reference: input.donationId,
      notification_url: webhookUrl,
      payer: { email: input.email },
    }),
  });
}

export async function getPayment(paymentId: string): Promise<MercadoPagoPayment> {
  return requestPayment<MercadoPagoPayment>(`/v1/payments/${encodeURIComponent(paymentId)}`);
}

export function isValidWebhookSignature(input: {
  signature: string | null;
  requestId: string | null;
  dataId: string | null;
}): boolean {
  const { webhookSecret } = getConfig();
  if (!input.signature || !input.requestId || !input.dataId) return false;

  const parts = new Map(
    input.signature.split(",").map((part) => {
      const separator = part.indexOf("=");
      return separator < 0
        ? ["", ""]
        : [part.slice(0, separator).trim(), part.slice(separator + 1).trim()];
    }),
  );
  const timestamp = parts.get("ts");
  const receivedHash = parts.get("v1");
  if (!timestamp || !receivedHash || !/^[a-f\d]{64}$/i.test(receivedHash)) return false;

  const manifest = `id:${input.dataId.toLowerCase()};request-id:${input.requestId};ts:${timestamp};`;
  const expectedHash = createHmac("sha256", webhookSecret).update(manifest).digest();
  const providedHash = Buffer.from(receivedHash, "hex");
  return providedHash.length === expectedHash.length && timingSafeEqual(providedHash, expectedHash);
}
