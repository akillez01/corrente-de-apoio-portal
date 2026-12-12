import type { Locale } from "@/lib/i18n/config";
import Image from "next/image";
import Link from "next/link";
import { getPublicPageCopy } from "@/lib/data/content";
import { getPointsByStatus } from "@/lib/data/network";
import { getPublicVolunteers } from "@/lib/data/volunteers";
import { AREA_LABELS, MODALIDADE_LABELS_EN, OFERTA_LABELS_EN } from "@/lib/domain/voluntariado";
import { IgrejasMapa, type MapaIgreja } from "@/components/rede/IgrejasMapa";
import { PontoForm } from "@/components/rede/PontoForm";
import type { DaimePoint } from "@/lib/types/domain";

export const revalidate = 60;

const CARD = "rounded-2xl border border-[#E2E7DE] bg-white p-5 text-sm";
const CHIP = "rounded-full bg-[#EEF3EC] px-2.5 py-1 text-[11.5px] font-medium text-[#2A6249]";
const BUTTON =
  "inline-flex items-center rounded-full border border-[#CBD6CB] px-3.5 py-1.5 text-[12.5px] font-semibold text-[#1D4032] transition hover:bg-[#F1F4EE]";

function hasCoordinates(point: DaimePoint): point is DaimePoint & { latitude: number; longitude: number } {
  return typeof point.latitude === "number" && typeof point.longitude === "number";
}

// Contato público escrito pelo voluntário: vira link só se for e-mail ou @instagram.
function contactHref(value: string): string | null {
  const trimmed = value.trim();
  if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed)) return `mailto:${trimmed}`;
  if (/^@[A-Za-z0-9._]{1,30}$/.test(trimmed)) return `https://instagram.com/${trimmed.slice(1)}`;
  return null;
}

export default async function IntegrarPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  const l = locale as Locale;
  const en = l === "en";
  const [t, about, points, volunteers] = await Promise.all([
    getPublicPageCopy("integrate", l),
    getPublicPageCopy("about", l),
    getPointsByStatus("aprovado"),
    getPublicVolunteers(),
  ]);
  const aboutCards = Array.from({ length: 6 }, (_, index) => ({
    title: about[`card${index + 1}Title`],
    text: about[`card${index + 1}Text`],
  }));
  const registrationSteps = [1, 2, 3];

  const byCountry = new Map<string, DaimePoint[]>();
  for (const point of points) {
    byCountry.set(point.pais, [...(byCountry.get(point.pais) ?? []), point]);
  }
  const mapped = points.filter(hasCoordinates);
  const mapData: MapaIgreja[] = mapped.map((point) => ({
    id: point.id,
    nome: point.nome,
    local: [point.municipio, point.estado, point.pais].filter(Boolean).join(" · "),
    latitude: point.latitude,
    longitude: point.longitude,
  }));

  return (
    <main className="min-h-[65vh] bg-[#F8F7F1] px-5 py-10 sm:px-8 sm:py-14">
      <div className="mx-auto max-w-[1080px]">
        {t.imageUrl && (
          <div className="relative mb-8 h-48 overflow-hidden rounded-3xl bg-[#EAE6D8] sm:h-72">
            <Image src={t.imageUrl} alt={t.imageAlt} fill sizes="(min-width: 1080px) 1080px, 100vw" className="object-cover" />
          </div>
        )}
        <p className="text-[11px] font-semibold uppercase tracking-[.2em] text-[#96743B]">{t.eyebrow}</p>
        <h1 className="mt-3 max-w-[820px] font-serif text-[clamp(34px,5.5vw,58px)] font-medium leading-[1.05] tracking-[-.03em] text-[#16392D]">
          {t.title}
        </h1>
        <p className="mt-4 max-w-[720px] text-base leading-7 text-[#4E6256] sm:text-lg">{t.intro}</p>

        <section id="o-que-e" className="mt-10 scroll-mt-24">
          <h2 className="max-w-[820px] font-serif text-3xl font-medium leading-tight text-[#1D4032] sm:text-4xl">
            {about.title}
          </h2>
          <p className="mt-4 max-w-[820px] text-base leading-7 text-[#4E6256] sm:text-lg">{about.intro}</p>
          <div className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {aboutCards.map((card) => (
              <article key={card.title} className="rounded-2xl bg-white p-5">
                <h3 className="font-serif text-lg font-medium text-[#1D4032]">{card.title}</h3>
                <p className="mt-2 text-sm leading-6 text-[#4E6256]">{card.text}</p>
              </article>
            ))}
          </div>
          <div className="mt-6 flex flex-wrap items-center justify-between gap-4">
            <p className="max-w-[720px] font-serif text-lg leading-7 text-[#2A6249]">{about.closing}</p>
            <Link href={`/${l}/voluntariar`} className={`${BUTTON} border-[#1D4032] bg-[#1D4032] px-5 py-3 text-white hover:bg-[#16392D]`}>
              {about.ctaLabel}
              <span aria-hidden="true" className="ml-2">→</span>
            </Link>
          </div>
        </section>

        <section className="mt-8 grid gap-5 border-y border-[#DDE5DC] py-6 sm:grid-cols-[1fr_auto] sm:items-end">
          <div>
            <h2 className="font-serif text-2xl font-medium text-[#1D4032]">{t.whatIsTitle}</h2>
            <p className="mt-3 max-w-[720px] text-sm leading-7 text-[#4E6256] sm:text-base">{t.whatIsText}</p>
          </div>
          <a href="#cadastro" className={`${BUTTON} border-[#1D4032] bg-[#1D4032] px-5 py-3 text-white hover:bg-[#16392D]`}>
            {t.tabRegister}
          </a>
        </section>

        <section className="mt-8">
          <h2 className="font-serif text-2xl font-medium text-[#1D4032]">{t.registrationStepsTitle}</h2>
          <div className="mt-4 grid gap-3 md:grid-cols-3">
            {registrationSteps.map((step) => (
              <article key={step} className="rounded-2xl bg-[#EAF0E8] p-5">
                <h3 className="font-serif text-lg font-medium text-[#1D4032]">{t[`registrationStep${step}Title`]}</h3>
                <p className="mt-2 text-sm leading-6 text-[#4E6256]">{t[`registrationStep${step}Text`]}</p>
              </article>
            ))}
          </div>
        </section>

        <nav aria-label={t.eyebrow} className="mt-6 flex flex-wrap gap-2">
          <a href="#igrejas" className={BUTTON}>{t.tabChurches} · {points.length}</a>
          <a href="#voluntarios" className={BUTTON}>{t.tabVolunteers} · {volunteers.length}</a>
          <a href="#cadastro" className={`${BUTTON} border-[#1D4032] bg-[#1D4032] text-white hover:bg-[#16392D]`}>{t.tabRegister}</a>
        </nav>

        <section id="igrejas" className="mt-10 scroll-mt-24">
          <h2 className="font-serif text-2xl font-medium text-[#1D4032]">{t.mapTitle}</h2>
          <div className="mt-4">
            <IgrejasMapa igrejas={mapData} detailsLabel={t.mapDetails} />
          </div>
          {mapped.length < points.length && <p className="mt-2 text-xs text-[#66756A]">{t.mapMissing}</p>}

          <h2 className="mt-10 font-serif text-2xl font-medium text-[#1D4032]">{t.listTitle}</h2>
          {points.length ? (
            [...byCountry.entries()].map(([country, countryPoints]) => (
              <div key={country} className="mt-6">
                <h3 className="text-xs font-semibold uppercase tracking-[.16em] text-[#96743B]">
                  {country} · {countryPoints.length}
                </h3>
                <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                  {countryPoints.map((point) => {
                    const directions = hasCoordinates(point)
                      ? `https://www.google.com/maps/dir/?api=1&destination=${point.latitude},${point.longitude}`
                      : `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
                          [point.localizacao, point.municipio, point.estado, point.pais].filter(Boolean).join(", "),
                        )}`;
                    return (
                      <article key={point.id} id={`igreja-${point.id}`} className="scroll-mt-24 overflow-hidden rounded-2xl border border-[#E2E7DE] bg-white text-sm">
                        {point.fotoUrl && (
                          <div className="relative h-40 bg-[#EAE6D8]">
                            <Image src={point.fotoUrl} alt={point.nome} fill sizes="(min-width: 1024px) 340px, (min-width: 640px) 50vw, 100vw" className="object-cover" />
                          </div>
                        )}
                        <div className="p-5">
                          <h4 className="font-serif text-lg font-medium text-[#1D4032]">{point.nome}</h4>
                          <p className="mt-1 text-[#5C6F63]">{[point.municipio, point.estado].filter(Boolean).join(" · ")}</p>
                          <p className="mt-2 text-[#334B40]">{point.localizacao}</p>
                          {point.dirigente && (
                            <p className="mt-2 text-[#334B40]"><span className="font-semibold">{t.leaderLabel}:</span> {point.dirigente}</p>
                          )}
                          {point.diasTrabalho && (
                            <p className="mt-1 text-[#334B40]"><span className="font-semibold">{t.workDaysLabel}:</span> {point.diasTrabalho}</p>
                          )}
                          <p className="mt-1 text-[#334B40]"><span className="font-semibold">{t.contactLabel}:</span> {point.contatoAcolhimento}</p>
                          {point.siteOuInstagram && (
                            <a
                              href={point.siteOuInstagram}
                              target="_blank"
                              rel="noopener noreferrer nofollow"
                              className="mt-2 inline-block break-all text-[#2A6249] underline"
                            >
                              {point.siteOuInstagram.replace(/^https?:\/\/(www\.)?/, "")}
                            </a>
                          )}
                          {point.historia && (
                            <details className="mt-3 rounded-xl bg-[#F8F7F1] px-3.5 py-2.5">
                              <summary className="cursor-pointer text-[12.5px] font-semibold text-[#1D4032]">{t.historyLabel}</summary>
                              <p className="mt-2 whitespace-pre-line leading-6 text-[#4E6256]">{point.historia}</p>
                            </details>
                          )}
                          <a href={directions} target="_blank" rel="noopener noreferrer" className={`${BUTTON} mt-4`}>
                            {t.directionsLabel}
                          </a>
                        </div>
                      </article>
                    );
                  })}
                </div>
              </div>
            ))
          ) : (
            <p className="mt-4 rounded-2xl border border-dashed border-[#CBD6CB] bg-white/70 px-6 py-8 text-center text-sm text-[#66756A]">
              {t.listEmpty}
            </p>
          )}
        </section>

        <section id="voluntarios" className="mt-14 scroll-mt-24">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <h2 className="font-serif text-2xl font-medium text-[#1D4032]">{t.volunteersTitle}</h2>
              <p className="mt-2 max-w-[640px] text-sm leading-6 text-[#5C6F63]">{t.volunteersIntro}</p>
            </div>
            <Link href={`/${l}/voluntariar`} className={BUTTON}>{t.volunteerCta}</Link>
          </div>
          {volunteers.length ? (
            <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {volunteers.map((volunteer) => {
                const href = volunteer.contatoPublico ? contactHref(volunteer.contatoPublico) : null;
                const teamMail = `mailto:${t.teamEmail}?subject=${encodeURIComponent(
                  `${en ? "Contact with volunteer" : "Contato com voluntário"}: ${volunteer.nome}`,
                )}`;
                return (
                  <article key={volunteer.id} className={`${CARD} flex flex-col`}>
                    <h3 className="font-serif text-lg font-medium text-[#1D4032]">{volunteer.nome}</h3>
                    <p className="mt-1 text-[#5C6F63]">
                      {[volunteer.cidade, volunteer.estado, volunteer.pais].filter(Boolean).join(" · ")}
                      {volunteer.modalidade ? ` · ${en ? (MODALIDADE_LABELS_EN[volunteer.modalidade] ?? volunteer.modalidade) : volunteer.modalidade}` : ""}
                    </p>
                    {volunteer.profissao && <p className="mt-2 font-medium text-[#334B40]">{volunteer.profissao}</p>}
                    <div className="mt-3 flex flex-wrap gap-1.5">
                      {volunteer.areasAtuacao.map((area) => (
                        <span key={area} className={CHIP}>{AREA_LABELS[area]?.[en ? "en" : "pt"] ?? area}</span>
                      ))}
                    </div>
                    <p className="mt-3 line-clamp-4 whitespace-pre-line leading-6 text-[#4E6256]">{volunteer.habilidades}</p>
                    {volunteer.ofertas.length > 0 && (
                      <p className="mt-2 text-[12.5px] text-[#5C6F63]">
                        <span className="font-semibold">{t.volunteerOffers}:</span>{" "}
                        {volunteer.ofertas.map((oferta) => (en ? (OFERTA_LABELS_EN[oferta] ?? oferta) : oferta)).join(", ")}
                      </p>
                    )}
                    <div className="mt-auto pt-4">
                      {volunteer.contatoPublico ? (
                        href ? (
                          <a href={href} target="_blank" rel="noopener noreferrer nofollow" className="break-all text-[#2A6249] underline">
                            {volunteer.contatoPublico}
                          </a>
                        ) : (
                          <p className="break-all text-[#334B40]">{volunteer.contatoPublico}</p>
                        )
                      ) : (
                        <a href={teamMail} className={BUTTON}>{t.volunteerContactTeam}</a>
                      )}
                    </div>
                  </article>
                );
              })}
            </div>
          ) : (
            <p className="mt-4 rounded-2xl border border-dashed border-[#CBD6CB] bg-white/70 px-6 py-8 text-center text-sm text-[#66756A]">
              {t.volunteersEmpty}
            </p>
          )}
        </section>

        <section id="cadastro" className="mt-14 max-w-[820px] scroll-mt-24">
          <h2 className="font-serif text-2xl font-medium text-[#1D4032]">{t.formTitle}</h2>
          <p className="mb-4 mt-2 text-sm leading-6 text-[#5C6F63]">{t.formIntro}</p>
          <PontoForm locale={l} />
          {t.note && (
            <p className="mt-5 rounded-xl border border-[#E7DDBF] bg-[#FFF9E9] px-5 py-4 text-sm leading-6 text-[#685835]">
              {t.note}
            </p>
          )}
        </section>
        <div className="mt-10 border-t border-[#DDE5DC] pt-6">
          <p className="max-w-[720px] text-sm leading-7 text-[#4E6256]">{t.registrationForward}</p>
          <Link href={`/${l}/voluntariar`} className={`${BUTTON} mt-4 border-[#1D4032] bg-[#1D4032] px-5 py-3 text-white hover:bg-[#16392D]`}>
            {t.volunteerCta}
            <span aria-hidden="true" className="ml-2">→</span>
          </Link>
        </div>
      </div>
    </main>
  );
}
