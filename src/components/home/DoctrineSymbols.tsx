"use client";

import Image from "next/image";
import { useRef, useState } from "react";
import type { DoctrineSymbol } from "@/lib/content/doutrina";
import { EASE, FULL, gsap, useGSAP } from "@/lib/gsap";
import { StarSeal } from "./StarSeal";

type Props = {
  title: string;
  intro: string;
  symbols: DoctrineSymbol[];
};

// Seção "Os símbolos da doutrina": uma lista de símbolos (abas) e uma
// figura grande que troca com uma transição cruzada. Sem script, a
// primeira figura e todos os nomes continuam visíveis.
export function DoctrineSymbols({ title, intro, symbols }: Props) {
  const [active, setActive] = useState(0);
  const scope = useRef<HTMLElement>(null);
  const tabs = useRef<Array<HTMLButtonElement | null>>([]);

  const { contextSafe } = useGSAP({ scope });

  const select = contextSafe((next: number) => {
    if (next === active) return;
    const root = scope.current;
    setActive(next);
    if (!root || !window.matchMedia(FULL).matches) return;
    const fig = root.querySelector(`[data-figure="${next}"]`);
    const caption = root.querySelector("[data-symbol-text]");
    if (fig) gsap.fromTo(fig, { scale: 1.08, opacity: 0 }, { scale: 1, opacity: 1, duration: 0.9, ease: EASE.out, clearProps: "opacity,transform" });
    if (caption) gsap.fromTo(caption, { y: 14, opacity: 0 }, { y: 0, opacity: 1, duration: 0.6, ease: EASE.out, clearProps: "opacity,transform" });
    const strokes = fig?.querySelectorAll<SVGGeometryElement>("[data-seal-stroke]");
    strokes?.forEach((p) => {
      const len = p.getTotalLength?.() ?? 300;
      gsap.fromTo(p, { strokeDasharray: len, strokeDashoffset: len }, { strokeDashoffset: 0, duration: 1.6, ease: "power2.inOut" });
    });
  });

  const onKey = (e: React.KeyboardEvent, index: number) => {
    const last = symbols.length - 1;
    const map: Record<string, number> = {
      ArrowDown: index === last ? 0 : index + 1,
      ArrowRight: index === last ? 0 : index + 1,
      ArrowUp: index === 0 ? last : index - 1,
      ArrowLeft: index === 0 ? last : index - 1,
      Home: 0,
      End: last,
    };
    if (!(e.key in map)) return;
    e.preventDefault();
    const next = map[e.key];
    select(next);
    tabs.current[next]?.focus();
  };

  const current = symbols[active];

  return (
    <section
      ref={scope}
      data-section
      aria-labelledby="simbolos-titulo"
      className="bg-[#173A2C] px-5 py-24 text-[#F2F5F0] sm:px-8 lg:py-28"
    >
      <div className="mx-auto grid max-w-[1280px] gap-12 lg:grid-cols-12 lg:gap-10">
        <div className="lg:col-span-5">
          <h2
            id="simbolos-titulo"
            data-rise
            className="text-balance font-serif text-[clamp(36px,4.4vw,64px)] font-medium leading-[1.02] tracking-[-.03em]"
          >
            {title}
          </h2>
          <p data-rise className="mt-5 max-w-[440px] text-lg leading-8 text-[#DCE6DD]">
            {intro}
          </p>

          <div role="tablist" aria-label={title} aria-orientation="vertical" className="mt-10 grid gap-1.5">
            {symbols.map((symbol, index) => {
              const selected = index === active;
              return (
                <button
                  key={symbol.id}
                  ref={(el) => {
                    tabs.current[index] = el;
                  }}
                  type="button"
                  role="tab"
                  id={`simbolo-tab-${symbol.id}`}
                  aria-selected={selected}
                  aria-controls="simbolo-painel"
                  tabIndex={selected ? 0 : -1}
                  data-rise
                  data-press
                  onClick={() => select(index)}
                  onKeyDown={(e) => onKey(e, index)}
                  className={`group flex items-center gap-4 rounded-xl px-3 py-2.5 text-left transition-colors duration-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E3B65A] ${
                    selected ? "bg-[#21503D]" : "hover:bg-[#1D4635]"
                  }`}
                >
                  <span className="relative h-14 w-14 shrink-0 overflow-hidden rounded-lg bg-[#21503D]">
                    {symbol.image ? (
                      <Image
                        src={symbol.image.src}
                        alt=""
                        fill
                        sizes="56px"
                        className="object-cover transition-transform duration-500 group-hover:scale-110"
                        style={{ objectPosition: symbol.image.position }}
                      />
                    ) : (
                      <StarSeal className="absolute inset-1.5 text-[#E3B65A]" />
                    )}
                  </span>
                  <span
                    className={`font-serif text-[22px] leading-tight transition-colors sm:text-2xl ${
                      selected ? "text-[#F4D58D]" : "text-[#F2F5F0] group-hover:text-white"
                    }`}
                  >
                    {symbol.name}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        <div
          id="simbolo-painel"
          role="tabpanel"
          aria-labelledby={`simbolo-tab-${current.id}`}
          className="lg:col-span-7"
        >
          <div data-rise className="relative aspect-[4/3] overflow-hidden rounded-2xl bg-[#0F2D22]">
            {symbols.map((symbol, index) => (
              <div
                key={symbol.id}
                data-figure={index}
                aria-hidden={index !== active}
                className={`absolute inset-0 ${
                  index === active ? "opacity-100" : "pointer-events-none opacity-0"
                }`}
              >
                {symbol.image ? (
                  <Image
                    src={symbol.image.src}
                    alt={symbol.image.alt}
                    fill
                    sizes="(min-width: 1024px) 56vw, 100vw"
                    className="object-cover"
                    style={{ objectPosition: symbol.image.position }}
                  />
                ) : (
                  <div className="flex h-full items-center justify-center bg-[#0F2D22]">
                    <StarSeal className="h-[62%] w-[62%] text-[#E3B65A]" title={symbol.name} />
                  </div>
                )}
              </div>
            ))}
          </div>
          <div data-symbol-text aria-live="polite" className="mt-7 max-w-[620px]">
            <h3 className="font-serif text-3xl font-medium text-[#F4D58D]">{current.name}</h3>
            <p className="mt-3 text-lg leading-8 text-[#F2F5F0]">{current.text}</p>
          </div>
        </div>
      </div>
    </section>
  );
}
