"use client";

import { useRef } from "react";
import { DUR, EASE, FULL, ScrollTrigger, gsap, useGSAP } from "@/lib/gsap";

// Camada de movimento da página inicial.
// - Hero: a foto da Madrinha Rita entra com um leve zoom, depois "respira"
//   devagar e desce em paralaxe ao rolar; o selo da estrela se traça.
// - Seções: título, texto e imagens sobem em sequência ao entrar na tela.
// - Botões: atração magnética leve, seta que avança e resposta ao toque.
// Tudo é animado a partir do estado visível (gsap.from), então sem script
// ou com movimento reduzido o conteúdo aparece normalmente.
export function HomeMotion({ children }: { children: React.ReactNode }) {
  const scope = useRef<HTMLDivElement>(null);

  useGSAP(
    () => {
      const root = scope.current;
      if (!root) return;
      const mm = gsap.matchMedia();

      mm.add(FULL, () => {
        const q = gsap.utils.selector(root);

        // Hero: entrada
        const intro = gsap.timeline({ defaults: { ease: EASE.out } });
        intro
          .from(q("[data-hero-img]"), { scale: 1.14, opacity: 0, duration: DUR.hero })
          .from(
            q("[data-hero-word]"),
            { yPercent: 110, opacity: 0, duration: DUR.enter, stagger: 0.06 },
            0.25,
          )
          .from(
            q("[data-hero-fade]"),
            { y: 22, opacity: 0, duration: DUR.enter, stagger: 0.09 },
            0.6,
          );

        // Selo: traço desenhado, depois uma pulsação lenta
        q("[data-seal-stroke]").forEach((el) => {
          const path = el as unknown as SVGGeometryElement;
          const len = path.getTotalLength?.() ?? 300;
          gsap.fromTo(
            path,
            { strokeDasharray: len, strokeDashoffset: len },
            { strokeDashoffset: 0, duration: 1.8, ease: "power2.inOut", delay: 0.5 },
          );
        });
        gsap.from(q("[data-seal]"), {
          scale: 0.6,
          opacity: 0,
          rotate: -30,
          duration: 1.2,
          ease: "back.out(1.6)",
          delay: 0.35,
        });
        gsap.to(q("[data-seal-breathe]"), {
          scale: 1.06,
          duration: 3.2,
          ease: EASE.soft,
          yoyo: true,
          repeat: -1,
          delay: 2.2,
        });

        // Foto: respiração contínua e paralaxe na rolagem
        gsap.to(q("[data-hero-breathe]"), {
          scale: 1.06,
          xPercent: -1.2,
          duration: 14,
          ease: EASE.soft,
          yoyo: true,
          repeat: -1,
        });
        const hero = q("[data-hero]")[0];
        if (hero) {
          gsap.to(q("[data-hero-parallax]"), {
            yPercent: 12,
            ease: "none",
            scrollTrigger: { trigger: hero, start: "top top", end: "bottom top", scrub: true },
          });
          gsap.to(q("[data-seal]"), {
            y: -60,
            ease: "none",
            scrollTrigger: { trigger: hero, start: "top top", end: "bottom top", scrub: true },
          });
        }

        // Seções: as partes sobem em sequência
        q("[data-section]").forEach((section) => {
          const parts = section.querySelectorAll("[data-rise]");
          if (!parts.length) return;
          gsap.from(parts, {
            y: 28,
            opacity: 0,
            duration: DUR.enter,
            ease: EASE.out,
            stagger: 0.08,
            scrollTrigger: { trigger: section, start: "top 78%", once: true },
          });
        });

        // Botões magnéticos
        const cleanups: Array<() => void> = [];
        q("[data-magnetic]").forEach((el) => {
          const btn = el as HTMLElement;
          const xTo = gsap.quickTo(btn, "x", { duration: 0.4, ease: "power3" });
          const yTo = gsap.quickTo(btn, "y", { duration: 0.4, ease: "power3" });
          const arrow = btn.querySelector("[data-arrow]");
          const move = (e: PointerEvent) => {
            if (e.pointerType !== "mouse") return;
            const r = btn.getBoundingClientRect();
            xTo((e.clientX - (r.left + r.width / 2)) * 0.18);
            yTo((e.clientY - (r.top + r.height / 2)) * 0.28);
          };
          const enter = () => arrow && gsap.to(arrow, { x: 5, duration: DUR.hover, ease: EASE.out });
          const leave = () => {
            xTo(0);
            yTo(0);
            if (arrow) gsap.to(arrow, { x: 0, duration: DUR.hover, ease: EASE.out });
          };
          btn.addEventListener("pointermove", move);
          btn.addEventListener("pointerenter", enter);
          btn.addEventListener("pointerleave", leave);
          cleanups.push(() => {
            btn.removeEventListener("pointermove", move);
            btn.removeEventListener("pointerenter", enter);
            btn.removeEventListener("pointerleave", leave);
          });
        });

        ScrollTrigger.refresh();
        return () => cleanups.forEach((fn) => fn());
      });

      // Resposta ao toque vale também com movimento reduzido (sem deslocamento)
      const press = (e: Event) => {
        const target = (e.target as HTMLElement).closest("[data-press]");
        if (target) gsap.fromTo(target, { scale: 0.96 }, { scale: 1, duration: 0.35, ease: EASE.out });
      };
      root.addEventListener("pointerdown", press);
      return () => {
        root.removeEventListener("pointerdown", press);
        mm.revert();
      };
    },
    { scope },
  );

  return <div ref={scope}>{children}</div>;
}
