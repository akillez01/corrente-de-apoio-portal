"use client";

import type { Locale } from "@/lib/i18n/config";
import { MAX_UPLOAD_BYTES, MAX_UPLOAD_LABEL } from "@/lib/storage/limits";
import { appCheckRequestHeaders } from "@/lib/firebase/client";
import { useRef, useState } from "react";
import { HONEYPOT, INPUT, LABEL, SUBMIT } from "./formStyles";
import { MapaPicker } from "./MapaPicker";

const TEXT = {
  pt: {
    name: "Nome da igreja / ponto *",
    location: "Endereço (rua, número, bairro ou referência) *",
    city: "Município *",
    state: "Estado",
    country: "País *",
    leader: "Dirigente / responsável",
    workDays: "Dias e horários dos trabalhos",
    workDaysPlaceholder: "Ex.: concentração dias 15 e 30, hinários oficiais do calendário",
    history: "História da igreja",
    historyPlaceholder: "Como e quando começou, quem fundou, trajetória…",
    contact: "Contato do acolhimento (nome e telefone ou e-mail) *",
    link: "Site ou perfil do Instagram",
    photo: `Foto da igreja (opcional, JPEG/PNG/WebP até ${MAX_UPLOAD_LABEL})`,
    yourEmail: "Seu e-mail (não publicado, para a equipe confirmar o cadastro) *",
    consent: "Confirmo que o responsável pela igreja autorizou a divulgação destas informações, da foto e dos contatos no portal. *",
    submit: "Cadastrar igreja",
    sending: "Enviando…",
    errorFile: `A foto deve ter até ${MAX_UPLOAD_LABEL}.`,
    errorGeneric: "Não foi possível enviar o cadastro.",
    success: "Igreja enviada! Ela aparece no mapa e na lista depois da revisão da equipe.",
    another: "Cadastrar outra",
  },
  en: {
    name: "Church / point name *",
    location: "Address (street, number, neighborhood or landmark) *",
    city: "City *",
    state: "State",
    country: "Country *",
    leader: "Leader / person in charge",
    workDays: "Days and times of the works",
    workDaysPlaceholder: "E.g. concentration on the 15th and 30th, official calendar hymnals",
    history: "Church history",
    historyPlaceholder: "How and when it began, who founded it, its path…",
    contact: "Welcome contact (name and phone or email) *",
    link: "Website or Instagram profile",
    photo: `Photo of the church (optional, JPEG/PNG/WebP up to ${MAX_UPLOAD_LABEL})`,
    yourEmail: "Your email (not published, so the team can confirm) *",
    consent: "I confirm the person in charge of the church authorized publishing this information, the photo and the contacts on the portal. *",
    submit: "Register church",
    sending: "Sending…",
    errorFile: `The photo must be up to ${MAX_UPLOAD_LABEL}.`,
    errorGeneric: "Could not submit the form.",
    success: "Church submitted! It will appear on the map and list after team review.",
    another: "Register another",
  },
} as const;

export function PontoForm({ locale }: { locale: Locale }) {
  const t = TEXT[locale] ?? TEXT.pt;
  const formRef = useRef<HTMLFormElement>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);

  function getAddress() {
    const form = formRef.current;
    if (!form) return "";
    return ["localizacao", "municipio", "estado", "pais"]
      .map((name) => (form.elements.namedItem(name) as HTMLInputElement | null)?.value.trim() ?? "")
      .filter(Boolean)
      .join(", ");
  }

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    const form = event.currentTarget;
    const data = new FormData(form);
    const foto = data.get("foto");
    if (foto instanceof File && foto.size > MAX_UPLOAD_BYTES) {
      setError(t.errorFile);
      return;
    }
    setLoading(true);
    try {
      const response = await fetch("/api/pontos", {
        method: "POST",
        headers: await appCheckRequestHeaders(),
        body: data,
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) {
        setError(result.error ?? t.errorGeneric);
        return;
      }
      setSuccess(true);
    } catch {
      setError(t.errorGeneric);
    } finally {
      setLoading(false);
    }
  }

  return (
    <>
      {success && (
        <div role="status" className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#CFE3D6] bg-[#EFF7F1] p-5 text-sm text-[#1F4E39]">
          <span>{t.success}</span>
          <button type="button" onClick={() => setSuccess(false)} className="font-semibold underline">
            {t.another}
          </button>
        </div>
      )}
      {!success && (
      <form
        ref={formRef}
        onSubmit={handleSubmit}
        className="relative flex flex-col gap-3 rounded-2xl border border-border bg-white p-4 sm:p-5"
      >
        <label className={HONEYPOT} aria-hidden="true">
          Website
          <input name="website" tabIndex={-1} autoComplete="off" />
        </label>
        <label className={LABEL}>
          {t.name}
          <input name="nome" required maxLength={120} className={INPUT} />
        </label>
        <label className={LABEL}>
          {t.location}
          <input name="localizacao" required maxLength={200} className={INPUT} />
        </label>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <label className={LABEL}>
            {t.city}
            <input name="municipio" required maxLength={100} className={INPUT} />
          </label>
          <label className={LABEL}>
            {t.state}
            <input name="estado" maxLength={60} className={INPUT} />
          </label>
          <label className={LABEL}>
            {t.country}
            <input name="pais" required maxLength={60} defaultValue={locale === "en" ? "" : "Brasil"} className={INPUT} />
          </label>
        </div>

        <MapaPicker locale={locale === "en" ? "en" : "pt"} getAddress={getAddress} />

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <label className={LABEL}>
            {t.leader}
            <input name="dirigente" maxLength={120} className={INPUT} />
          </label>
          <label className={LABEL}>
            {t.workDays}
            <input name="diasTrabalho" maxLength={300} placeholder={t.workDaysPlaceholder} className={INPUT} />
          </label>
        </div>
        <label className={LABEL}>
          {t.history}
          <textarea name="historia" maxLength={3000} placeholder={t.historyPlaceholder} className={`${INPUT} min-h-[110px] resize-y`} />
        </label>
        <label className={LABEL}>
          {t.contact}
          <input name="contatoAcolhimento" required maxLength={200} className={INPUT} />
        </label>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <label className={LABEL}>
            {t.link}
            <input name="siteOuInstagram" maxLength={300} placeholder="https://… ou @perfil" className={INPUT} />
          </label>
          <label className={LABEL}>
            {t.yourEmail}
            <input name="cadastradoPorEmail" type="email" required maxLength={160} autoComplete="email" className={INPUT} />
          </label>
        </div>
        <label className={LABEL}>
          {t.photo}
          <input
            name="foto"
            type="file"
            accept="image/jpeg,image/png,image/webp"
            className="mt-1 w-full rounded-lg border border-dashed border-border bg-bg px-3.5 py-3 text-[12.5px]"
          />
        </label>
        <label className="flex items-start gap-2.5 rounded-lg border border-border bg-bg p-3.5 text-[12.5px]">
          <input name="consentimento" type="checkbox" value="sim" required className="mt-0.5" />
          <span>{t.consent}</span>
        </label>
        {error && <p role="alert" className="text-[13px] text-urgent">{error}</p>}
        <button type="submit" disabled={loading} className={SUBMIT}>
          {loading ? t.sending : t.submit}
        </button>
      </form>
      )}
    </>
  );
}
