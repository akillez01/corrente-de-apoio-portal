import type { Locale } from "@/lib/i18n/config";
import Image from "next/image";
import Link from "next/link";
import { DoctrineSymbols } from "@/components/home/DoctrineSymbols";
import { HomeMotion } from "@/components/home/HomeMotion";
import { StarSeal } from "@/components/home/StarSeal";
import { IMAGE_CREDITS, getDoctrineSymbols } from "@/lib/content/doutrina";
import { getPublicPageCopy } from "@/lib/data/content";
import { getPageCopyDefaults } from "@/lib/types/siteContent";

export const revalidate = 60;

const PATHS = ["preciso-de-ajuda", "doar", "voluntariar", "projetar", "integrar"] as const;

const focusRing =
  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#A17D3B] focus-visible:ring-offset-2";

export default async function PortalPublicoPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  const l = locale as Locale;
  const t = await getPublicPageCopy("home", l);
  const defaults = getPageCopyDefaults("home", l);
  const heroImageUrl = t.imageUrl || defaults.imageUrl;
  const heroImageAlt = t.imageAlt || defaults.imageAlt;
  const paths = PATHS.map((href, index) => ({
    href,
    title: t[`path${index + 1}Title`],
    text: t[`path${index + 1}Text`],
  }));
  const doctrine = getDoctrineSymbols(l);
  const titleWords = t.title.split(" ");

  return (
    <main className="bg-[#F2F5F0] text-[#193B2F]">
      <HomeMotion>
        {/* Hero: retrato da Madrinha Rita e o selo da estrela */}
        <section
          data-hero
          className={
            heroImageUrl
              ? "relative grid lg:min-h-[clamp(600px,calc(100svh-5rem),800px)] lg:grid-cols-[minmax(0,0.92fr)_minmax(0,1.08fr)]"
              : "relative"
          }
        >
          {heroImageUrl && (
            <div className="relative">
              <div className="relative h-[46svh] min-h-[320px] overflow-hidden bg-[#DCE6DD] lg:h-full">
                <div data-hero-parallax className="absolute inset-x-0 -top-[6%] bottom-[-6%]">
                  <div data-hero-img className="absolute inset-0">
                    <div data-hero-breathe className="absolute inset-0">
                      <Image
                        src={heroImageUrl}
                        alt={heroImageAlt}
                        fill
                        priority
                        sizes="(min-width: 1024px) 46vw, 100vw"
                        className="object-cover object-[center_30%]"
                      />
                    </div>
                  </div>
                </div>
              </div>
              <div
                data-seal
                className="absolute -bottom-12 right-5 z-10 h-24 w-24 sm:h-28 sm:w-28 lg:bottom-[16%] lg:right-[-66px] lg:h-[132px] lg:w-[132px]"
              >
                <div
                  data-seal-breathe
                  className="flex h-full w-full items-center justify-center rounded-full bg-[#173A2C] text-[#E3B65A]"
                >
                  <StarSeal className="h-[70%] w-[70%]" />
                </div>
              </div>
            </div>
          )}

          <div className="flex flex-col justify-center px-6 pb-14 pt-16 sm:px-10 sm:pt-20 lg:py-16 lg:pl-[clamp(6rem,8vw,8.5rem)] lg:pr-[clamp(2rem,5vw,5rem)]">
            <h1 className="font-serif text-[clamp(36px,3.9vw,64px)] font-medium leading-[1.02] tracking-[-.035em]">
              {titleWords.map((word, index) => (
                <span key={`${word}-${index}`} className="inline-block overflow-hidden pb-[0.08em] align-top">
                  <span data-hero-word className="inline-block">
                    {word}
                    {index < titleWords.length - 1 ? " " : ""}
                  </span>
                </span>
              ))}
            </h1>
            <div data-hero-fade className="mt-7 max-w-[600px]">
              <p className="text-lg leading-8 text-[#22392E]">{t.intro1}</p>
              <details className="group mt-3">
                <summary
                  className={`inline-flex cursor-pointer list-none items-center gap-2 rounded-full py-2 text-[15px] font-semibold text-[#2A6249] transition-colors hover:text-[#193B2F] [&::-webkit-details-marker]:hidden ${focusRing}`}
                >
                  <span>{t.readMore}</span>
                  <span aria-hidden="true" className="transition-transform duration-300 group-open:rotate-180">
                    ⌄
                  </span>
                </summary>
                <div className="mt-2 space-y-4">
                  {[t.intro2, t.intro3].map((paragraph) => (
                    <p key={paragraph} className="text-lg leading-8 text-[#22392E]">
                      {paragraph}
                    </p>
                  ))}
                </div>
              </details>
            </div>
            <div data-hero-fade className="mt-8 flex flex-wrap items-center gap-3">
              <Link
                href={`/${l}/preciso-de-ajuda`}
                data-magnetic
                data-press
                className={`inline-flex min-h-12 items-center justify-center gap-3 rounded-full bg-[#2A6249] px-7 py-3.5 text-base font-semibold text-white transition-colors duration-300 hover:bg-[#193B2F] ${focusRing}`}
              >
                {paths[0].title}
                <span data-arrow aria-hidden="true" className="inline-block">
                  →
                </span>
              </Link>
              <Link
                href={`/${l}/voluntariar`}
                data-magnetic
                data-press
                className={`inline-flex min-h-12 items-center justify-center gap-3 rounded-full bg-[#DCE6DD] px-7 py-3.5 text-base font-semibold text-[#193B2F] transition-colors duration-300 hover:bg-[#C9D9CC] ${focusRing}`}
              >
                {paths[2].title}
                <span data-arrow aria-hidden="true" className="inline-block">
                  →
                </span>
              </Link>
            </div>
          </div>
        </section>

        {/* Caminhos na rede: lista em tipografia grande */}
        <section data-section aria-labelledby="caminhos-titulo" className="px-5 py-24 sm:px-8 lg:py-36">
          <div className="mx-auto max-w-[1280px]">
            <div className="flex flex-wrap items-end justify-between gap-6">
              <h2
                id="caminhos-titulo"
                data-rise
                className="max-w-[760px] text-balance font-serif text-[clamp(36px,4.4vw,64px)] font-medium leading-[1.02] tracking-[-.03em]"
              >
                {t.pathsTitle}
              </h2>
              <Link
                href={`/${l}/integrar#o-que-e`}
                data-rise
                data-magnetic
                data-press
                className={`inline-flex min-h-12 items-center gap-3 rounded-full bg-[#DCE6DD] px-6 py-3 text-base font-semibold text-[#193B2F] transition-colors duration-300 hover:bg-[#C9D9CC] ${focusRing}`}
              >
                {t.aboutLinkLabel}
                <span data-arrow aria-hidden="true" className="inline-block">
                  →
                </span>
              </Link>
            </div>
            <ul className="mt-14 grid gap-2">
              {paths.map((path) => (
                <li key={path.href} data-rise>
                  <Link
                    href={`/${l}/${path.href}`}
                    data-press
                    className={`group grid items-center gap-x-10 gap-y-2 rounded-2xl bg-white px-6 py-7 transition-colors duration-300 hover:bg-[#E4EDE6] sm:px-9 md:grid-cols-[minmax(0,5fr)_minmax(0,6fr)_auto] ${focusRing}`}
                  >
                    <h3 className="font-serif text-[clamp(28px,3vw,42px)] font-medium leading-tight tracking-[-.02em] text-[#193B2F]">
                      {path.title}
                    </h3>
                    <p className="text-lg leading-7 text-[#22392E]">{path.text}</p>
                    <span
                      aria-hidden="true"
                      className="hidden h-12 w-12 items-center justify-center rounded-full bg-[#F2F5F0] text-xl text-[#2A6249] transition-[transform,background-color,color] duration-300 group-hover:translate-x-1.5 group-hover:bg-[#2A6249] group-hover:text-white md:flex"
                    >
                      →
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        </section>

        <DoctrineSymbols title={doctrine.title} intro={doctrine.intro} symbols={doctrine.symbols} />

        {/* Fechamento */}
        <section data-section className="px-5 py-24 sm:px-8 lg:py-32">
          <div className="mx-auto grid max-w-[1280px] items-center gap-10 md:grid-cols-[auto_minmax(0,1fr)] md:gap-14">
            <div data-rise className="flex h-28 w-28 items-center justify-center rounded-full bg-[#173A2C] text-[#E3B65A] sm:h-36 sm:w-36">
              <StarSeal className="h-[68%] w-[68%]" />
            </div>
            <div>
              <p data-rise className="max-w-[860px] text-balance font-serif text-[clamp(24px,2.6vw,36px)] font-medium leading-[1.25] text-[#193B2F]">
                {t.closing}
              </p>
              <div data-rise className="mt-8 flex flex-wrap gap-3">
                <Link
                  href={`/${l}/doar`}
                  data-magnetic
                  data-press
                  className={`inline-flex min-h-12 items-center gap-3 rounded-full bg-[#2A6249] px-7 py-3.5 text-base font-semibold text-white transition-colors duration-300 hover:bg-[#193B2F] ${focusRing}`}
                >
                  {paths[1].title}
                  <span data-arrow aria-hidden="true" className="inline-block">
                    →
                  </span>
                </Link>
              </div>
            </div>
          </div>
          <p className="mx-auto mt-20 max-w-[1280px] text-[13px] leading-6 text-[#4A5F53]">
            {doctrine.credits}:{" "}
            {IMAGE_CREDITS.map((credit, index) => (
              <span key={credit.page}>
                <a href={credit.page} className="underline-offset-2 hover:underline" rel="noopener noreferrer" target="_blank">
                  {credit.title}
                </a>{" "}
                ({credit.creator}, {credit.licence})
                {index < IMAGE_CREDITS.length - 1 ? " · " : "."}
              </span>
            ))}
          </p>
        </section>
      </HomeMotion>
    </main>
  );
}
