"use client";

import type { Locale } from "@/lib/i18n/config";
import { useRouter } from "next/navigation";
import Image from "next/image";
import { useEffect, useRef, useState } from "react";

type Modal = "pix" | "paypal" | null;

const PAYPAL_AMOUNTS = [25, 50, 100];
const PIX_AMOUNTS = [25, 50, 100];
const donationSimulationEnabled = process.env.NEXT_PUBLIC_USE_FIREBASE_EMULATORS === "true";
const mercadoPagoSandboxEnabled = process.env.NEXT_PUBLIC_MERCADO_PAGO_SANDBOX === "true";

type PixPayment = {
  donationId: string;
  qrCode: string;
  qrCodeBase64: string;
  ticketUrl: string | null;
  status: string;
};

const TEXT = {
  pt: {
    donationsComingSoon: "As doações online estão em configuração. Tente novamente em breve.",
    donationsComingSoonShort: "As doações online estão em configuração.",
    couldNotSimulate: "Não foi possível simular a doação.",
    donationConfirmed: "Doação confirmada! Progresso atualizado.",
    couldNotStartPix: "Não foi possível iniciar o Pix. Tente novamente.",
    pixEmail: "E-mail da conta compradora de teste",
    pixAmount: "Valor da doação",
    pixCustomAmount: "Ou informe outro valor",
    generatePix: "Gerar Pix",
    pixWaiting: "Aguardando confirmação do Mercado Pago",
    processing: "Processando…",
    pixApproved: "Pix confirmado! A campanha foi atualizada.",
    pixExpiredOrFailed: "Este pagamento não foi aprovado. Gere um novo Pix.",
    newPix: "Gerar novo Pix",
    pixStatusFailed: "Ainda não recebemos a confirmação. A campanha será atualizada quando o Mercado Pago confirmar o pagamento.",
    copyPix: "Copiar código Pix",
    copiedPix: "Código Pix copiado.",
    copyFailed: "Não foi possível copiar o código.",
    anotherPix: "Fazer outra doação",
    supportNow: "Apoiar agora",
    payWithPix: "Doar com Pix",
    payWithPaypal: "Doar com PayPal (internacional)",
    devMode: "Modo de desenvolvimento: os botões abaixo simulam a confirmação do provedor de pagamento.",
    disabledNote: "Doações online estão em configuração. Este portal não processa pagamentos nesta etapa.",
    pixTitle: "Doar com Pix",
    pixSubtitle: "Escolha o valor e use o e-mail da conta compradora de teste.",
    sandboxWarning: "Ambiente de teste — nenhuma cobrança real será feita.",
    generatingPix: "Gerando Pix…",
    pixPrivacy: "O e-mail é enviado ao Mercado Pago para criar o pagamento; o portal não o guarda.",
    close: "Fechar",
    paypalTitle: "Doar com PayPal",
    paypalSubtitle:
      "Você será levado ao ambiente do PayPal para concluir a doação. O sistema não armazena nenhum dado de pagamento.",
    continuePaypal: "Continuar no PayPal (simulação)",
  },
  en: {
    donationsComingSoon: "Online donations are being set up. Please try again soon.",
    donationsComingSoonShort: "Online donations are being set up.",
    couldNotSimulate: "Could not simulate the donation.",
    donationConfirmed: "Donation confirmed! Progress updated.",
    couldNotStartPix: "Could not start Pix. Please try again.",
    pixEmail: "Test buyer account email",
    pixAmount: "Donation amount",
    pixCustomAmount: "Or enter another amount",
    generatePix: "Generate Pix",
    pixWaiting: "Waiting for Mercado Pago confirmation",
    processing: "Processing…",
    pixApproved: "Pix confirmed! The campaign has been updated.",
    pixExpiredOrFailed: "This payment was not approved. Generate a new Pix.",
    newPix: "Generate a new Pix",
    pixStatusFailed: "Confirmation has not arrived yet. The campaign will update when Mercado Pago confirms the payment.",
    copyPix: "Copy Pix code",
    copiedPix: "Pix code copied.",
    copyFailed: "Could not copy the code.",
    anotherPix: "Make another donation",
    supportNow: "Support now",
    payWithPix: "Donate with Pix",
    payWithPaypal: "Donate with PayPal (international)",
    devMode: "Development mode: the buttons below simulate the payment provider's confirmation.",
    disabledNote: "Online donations are being set up. This portal doesn't process payments at this stage.",
    pixTitle: "Donate with Pix",
    pixSubtitle: "Choose an amount and use the test buyer account email.",
    sandboxWarning: "Test environment — no real charge will be made.",
    generatingPix: "Generating Pix…",
    pixPrivacy: "Your email is sent to Mercado Pago to create the payment; the portal does not store it.",
    close: "Close",
    paypalTitle: "Donate with PayPal",
    paypalSubtitle: "You'll be taken to PayPal to complete the donation. The system stores no payment data.",
    continuePaypal: "Continue on PayPal (simulation)",
  },
} as const;

export function DonationPanel({ campaignId, locale }: { campaignId: string; locale: Locale }) {
  const t = TEXT[locale] ?? TEXT.pt;
  const router = useRouter();
  const [modal, setModal] = useState<Modal>(null);
  const [paypalAmount, setPaypalAmount] = useState(50);
  const [pixAmount, setPixAmount] = useState(50);
  const [pixEmail, setPixEmail] = useState("");
  const [pixPayment, setPixPayment] = useState<PixPayment | null>(null);
  const [pixIntentId, setPixIntentId] = useState<string | null>(null);
  const [pixStatusError, setPixStatusError] = useState(false);
  const [loading, setLoading] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const dialogRef = useRef<HTMLDivElement>(null);
  const dialogTriggerRef = useRef<HTMLElement | null>(null);

  function flash(msg: string) {
    setToast(msg);
    setTimeout(() => setToast(null), 2600);
  }

  useEffect(() => {
    if (!modal) return;
    const dialog = dialogRef.current;
    (dialog?.querySelector<HTMLElement>("[data-dialog-initial-focus]") ??
      dialog?.querySelector<HTMLElement>("button, input"))?.focus();

    function keepFocusInDialog(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setModal(null);
        return;
      }
      if (event.key !== "Tab" || !dialog) return;

      const focusable = dialog.querySelectorAll<HTMLElement>(
        'button:not([disabled]), input:not([disabled]), a[href]',
      );
      if (focusable.length === 0) {
        event.preventDefault();
        return;
      }
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    }

    window.addEventListener("keydown", keepFocusInDialog);
    return () => {
      window.removeEventListener("keydown", keepFocusInDialog);
      dialogTriggerRef.current?.focus();
    };
  }, [modal]);

  async function simular(valor: number, metodo: "pix" | "paypal") {
    if (!donationSimulationEnabled) {
      flash(t.donationsComingSoon);
      return;
    }
    setLoading(true);
    try {
      const res = await fetch("/api/dev/simular-doacao", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ campaignId, valor, metodo }),
      });
      if (!res.ok) {
        const { error } = await res.json();
        flash(error ?? t.couldNotSimulate);
        return;
      }
      setModal(null);
      flash(t.donationConfirmed);
      router.refresh();
    } finally {
      setLoading(false);
    }
  }

  async function createPix(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setLoading(true);
    setPixStatusError(false);
    const donationId = pixIntentId ?? crypto.randomUUID();
    setPixIntentId(donationId);
    try {
      const res = await fetch("/api/payments/mercadopago", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          campaignId,
          donationId,
          amount: pixAmount,
          email: pixEmail,
        }),
      });
      const result = await res.json().catch(() => ({}));
      if (!res.ok) {
        if (res.status < 500) setPixIntentId(null);
        flash(typeof result.error === "string" ? result.error : t.couldNotStartPix);
        return;
      }

      if (
        typeof result.donationId !== "string" ||
        (result.status !== "approved" &&
          (typeof result.qrCode !== "string" || typeof result.qrCodeBase64 !== "string"))
      ) {
        flash(t.couldNotStartPix);
        return;
      }
      setPixIntentId(result.donationId);
      if (result.status === "approved") {
        setPixPayment({
          donationId: result.donationId,
          qrCode: "",
          qrCodeBase64: "",
          ticketUrl: null,
          status: "approved",
        });
        flash(t.pixApproved);
        router.refresh();
        return;
      }
      setPixPayment({
        donationId: result.donationId,
        qrCode: result.qrCode,
        qrCodeBase64: result.qrCodeBase64,
        ticketUrl: typeof result.ticketUrl === "string" ? result.ticketUrl : null,
        status: "pending",
      });
    } catch {
      flash(t.couldNotStartPix);
    } finally {
      setLoading(false);
    }
  }

  const pixDonationId = pixPayment?.donationId;
  const pixPaymentStatus = pixPayment?.status;

  useEffect(() => {
    if (!pixDonationId || pixPaymentStatus !== "pending") return;

    let active = true;
    const checkStatus = async () => {
      try {
        const res = await fetch(
          `/api/payments/mercadopago?id=${encodeURIComponent(pixDonationId)}`,
          { cache: "no-store" },
        );
        if (!res.ok) throw new Error("Status indisponível.");
        const result = await res.json();
        const terminalStatus =
          result.status === "approved" ||
          ["rejected", "cancelled", "refunded", "charged_back"].includes(result.status);
        if (!active || !terminalStatus) return;

        setPixPayment((current) =>
          current ? { ...current, status: result.status } : current,
        );
        if (result.status === "approved") {
          flash(t.pixApproved);
          router.refresh();
        }
      } catch {
        if (active) setPixStatusError(true);
      }
    };

    const interval = setInterval(checkStatus, 5000);
    void checkStatus();
    return () => {
      active = false;
      clearInterval(interval);
    };
  }, [pixDonationId, pixPaymentStatus, router, t.pixApproved]);

  async function copyPixCode() {
    if (!pixPayment) return;
    try {
      await navigator.clipboard.writeText(pixPayment.qrCode);
      flash(t.copiedPix);
    } catch {
      flash(t.copyFailed);
    }
  }

  return (
    <>
      <div className="rounded-xl border border-border bg-bg p-5">
        <h4 className="mb-4 text-sm font-semibold text-ink">{t.supportNow}</h4>
        <div className="flex flex-col gap-2.5">
          <button
            onClick={(event) => {
              if (!mercadoPagoSandboxEnabled) {
                flash(t.donationsComingSoonShort);
                return;
              }
              dialogTriggerRef.current = event.currentTarget;
              setModal("pix");
            }}
            className="min-h-11 rounded-[10px] bg-primary px-5 py-3 text-sm font-semibold text-white transition hover:bg-primary-dark focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 active:scale-[.99]"
          >
            {t.payWithPix}
          </button>
          <button
            onClick={(event) => {
              if (!donationSimulationEnabled) {
                flash(t.donationsComingSoonShort);
                return;
              }
              dialogTriggerRef.current = event.currentTarget;
              setModal("paypal");
            }}
            className="min-h-11 rounded-[10px] border border-border bg-white px-5 py-3 text-sm font-semibold text-ink transition hover:border-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 active:scale-[.99]"
          >
            {t.payWithPaypal}
          </button>
        </div>
        <p className="mt-3 text-[13px] leading-5 text-muted">
          {mercadoPagoSandboxEnabled
            ? t.sandboxWarning
            : donationSimulationEnabled
              ? t.devMode
              : t.disabledNote}
        </p>
      </div>

      {modal === "pix" && (
        <div
          onClick={() => setModal(null)}
          className="fixed inset-0 z-[200] flex items-center justify-center bg-[rgba(20,30,24,.62)] p-4 sm:p-5"
        >
          <div
            ref={dialogRef}
            onClick={(e) => e.stopPropagation()}
            role="dialog"
            aria-modal="true"
            aria-labelledby="pix-dialog-title"
            aria-describedby="pix-dialog-description"
            tabIndex={-1}
            className="max-h-[88dvh] w-full max-w-[420px] overflow-y-auto rounded-2xl bg-white px-6 pb-6 pt-6 text-left"
          >
            <header className="-mx-6 -mt-6 mb-5 flex items-start justify-between gap-5 rounded-t-2xl bg-header px-6 py-5 text-white">
              <div>
                <h2 id="pix-dialog-title" className="font-serif text-xl font-semibold">
                  {t.pixTitle}
                </h2>
                <p id="pix-dialog-description" className="mt-2 text-sm leading-5 text-white/85">
                  {t.pixSubtitle}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setModal(null)}
                className="min-h-11 shrink-0 rounded px-2 text-sm font-semibold text-white underline underline-offset-4 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
              >
                {t.close}
              </button>
            </header>
            <p role="note" className="mb-5 bg-[#EDF6EF] px-3 py-2.5 text-sm font-medium leading-5 text-ink">
              {t.sandboxWarning}
            </p>
            {pixPayment?.status === "approved" ? (
              <div role="status" aria-live="polite" className="my-5 bg-[#EDF6EF] p-4 text-sm font-semibold text-primary">
                {t.pixApproved}
              </div>
            ) : pixPayment ? (
              <>
                <p role="status" aria-live="polite" className="mb-4 text-base font-semibold text-ink">
                  {t.pixWaiting}
                </p>
                <Image
                  src={`data:image/jpeg;base64,${pixPayment.qrCodeBase64}`}
                  alt={locale === "pt" ? "QR Code Pix do Mercado Pago" : "Mercado Pago Pix QR code"}
                  width={210}
                  height={210}
                  unoptimized
                  className="mx-auto mb-5 h-[210px] w-[210px]"
                />
                <div className="mb-4 max-h-28 overflow-y-auto break-all bg-bg p-3 text-left text-sm leading-5 text-ink">
                  <code className="font-mono">
                  {pixPayment.qrCode}
                  </code>
                </div>
                <button
                  type="button"
                  onClick={copyPixCode}
                  className="min-h-11 w-full rounded-[10px] border border-primary px-5 py-3 text-sm font-semibold text-primary transition hover:bg-[#EDF6EF] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2"
                >
                  {t.copyPix}
                </button>
                {pixStatusError && (
                  <p role="status" className="mt-3 text-[13px] leading-5 text-muted">{t.pixStatusFailed}</p>
                )}
                {pixPayment.ticketUrl && (
                  <a
                    href={pixPayment.ticketUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="mt-4 inline-block text-sm font-semibold text-primary underline underline-offset-4 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                  >
                    {locale === "pt" ? "Abrir pagamento no Mercado Pago" : "Open payment in Mercado Pago"}
                  </a>
                )}
              </>
            ) : (
              <form onSubmit={createPix} className="space-y-4">
                <label className="block text-sm font-semibold text-ink" htmlFor="pix-email">
                  {t.pixEmail}
                </label>
                <input
                  id="pix-email"
                  data-dialog-initial-focus
                  type="email"
                  autoComplete="email"
                  autoFocus
                  required
                  maxLength={254}
                  disabled={loading}
                  value={pixEmail}
                  onChange={(event) => setPixEmail(event.target.value)}
                  className="min-h-11 w-full rounded-lg border border-border bg-white px-3 py-2.5 text-base text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 disabled:bg-bg"
                />
                <fieldset>
                  <legend className="mb-2 text-sm font-semibold text-ink">{t.pixAmount}</legend>
                  <div className="grid grid-cols-3 gap-2">
                    {PIX_AMOUNTS.map((amount) => (
                      <button
                        type="button"
                        key={amount}
                        aria-pressed={amount === pixAmount}
                        disabled={loading}
                        onClick={() => setPixAmount(amount)}
                        className={
                          amount === pixAmount
                            ? "min-h-11 rounded-lg border border-primary bg-[#EDF6EF] px-3 text-sm font-semibold text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2"
                            : "min-h-11 rounded-lg border border-border bg-white px-3 text-sm font-medium text-ink transition hover:border-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2"
                        }
                      >
                        R$ {amount}
                      </button>
                    ))}
                  </div>
                </fieldset>
                <label className="block text-sm font-semibold text-ink" htmlFor="pix-amount">
                  {t.pixCustomAmount}
                </label>
                <input
                  id="pix-amount"
                  type="number"
                  min="1"
                  max="1000000"
                  step="0.01"
                  disabled={loading}
                  value={pixAmount}
                  onChange={(event) => setPixAmount(Number(event.target.value))}
                  className="min-h-11 w-full rounded-lg border border-border bg-white px-3 py-2.5 text-base text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 disabled:bg-bg"
                />
                <p className="text-[13px] leading-5 text-muted">{t.pixPrivacy}</p>
                <button
                  type="submit"
                  disabled={loading || !Number.isFinite(pixAmount) || pixAmount < 1}
                  className="min-h-11 w-full rounded-[10px] bg-primary px-5 py-3 text-sm font-semibold text-white transition hover:bg-primary-dark focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 active:scale-[.99] disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {loading ? t.generatingPix : t.generatePix}
                </button>
              </form>
            )}
            {pixPayment?.status && pixPayment.status !== "pending" && pixPayment.status !== "approved" && (
              <>
                <p role="status" className="mt-3 text-xs text-muted">{t.pixExpiredOrFailed}</p>
                <button
                  onClick={() => {
                    setPixPayment(null);
                    setPixIntentId(null);
                    setPixStatusError(false);
                  }}
                  className="mt-3 min-h-11 w-full rounded-[10px] border border-border px-5 py-3 text-sm font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2"
                >
                  {t.newPix}
                </button>
              </>
            )}
            {pixPayment?.status === "approved" && (
              <button
                onClick={() => {
                  setPixPayment(null);
                  setPixIntentId(null);
                  setPixStatusError(false);
                }}
                className="mt-4 min-h-11 w-full rounded-[10px] border border-border px-5 py-3 text-sm font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2"
              >
                {t.anotherPix}
              </button>
            )}
          </div>
        </div>
      )}

      {modal === "paypal" && (
        <div
          onClick={() => setModal(null)}
          className="fixed inset-0 z-[200] flex items-center justify-center bg-[rgba(20,30,24,.55)] p-5"
        >
          <div
            ref={dialogRef}
            onClick={(e) => e.stopPropagation()}
            role="dialog"
            aria-modal="true"
            aria-labelledby="paypal-dialog-title"
            aria-describedby="paypal-dialog-description"
            tabIndex={-1}
            className="w-full max-w-[390px] rounded-2xl bg-white p-7 text-center"
          >
            <h2 id="paypal-dialog-title" className="font-serif text-xl font-semibold">{t.paypalTitle}</h2>
            <p id="paypal-dialog-description" className="mt-1.5 text-balance text-[13px] text-muted">{t.paypalSubtitle}</p>
            <div className="my-4.5 flex justify-center gap-2">
              {PAYPAL_AMOUNTS.map((amount) => (
                <button
                  key={amount}
                  onClick={() => setPaypalAmount(amount)}
                  className={
                    amount === paypalAmount
                      ? "rounded-lg border border-primary bg-[#EDF6EF] px-3.5 py-2 text-sm font-semibold text-primary"
                      : "rounded-lg border border-border px-3.5 py-2 text-sm font-medium"
                  }
                >
                  € {amount}
                </button>
              ))}
            </div>
            <button
              disabled={loading}
              onClick={() => simular(paypalAmount, "paypal")}
              className="min-h-11 w-full rounded-[10px] bg-primary px-5 py-3 text-sm font-semibold text-white transition hover:bg-primary-dark focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 active:scale-[.99] disabled:opacity-60"
            >
              {loading ? t.processing : t.continuePaypal}
            </button>
            <button onClick={() => setModal(null)} className="mt-3 min-h-11 px-3 text-sm text-muted underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary">
              {t.close}
            </button>
          </div>
        </div>
      )}

      {toast && (
        <div role="status" aria-live="polite" className="fixed bottom-6 left-1/2 z-[300] max-w-[calc(100vw-2rem)] -translate-x-1/2 rounded-xl bg-header px-5 py-3 text-sm text-white">
          {toast}
        </div>
      )}
    </>
  );
}
