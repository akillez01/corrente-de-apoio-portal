"use client";

// Ponto único de entrada do GSAP no portal. Componentes importam daqui,
// nunca de "gsap" direto, para que os plugins sejam registrados uma vez só.
// Regras: animar só transform e opacity; todo movimento tem alternativa
// em prefers-reduced-motion; conteúdo nunca depende do script para aparecer.
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { useGSAP } from "@gsap/react";

gsap.registerPlugin(useGSAP, ScrollTrigger);

export const DUR = {
  press: 0.12,
  hover: 0.3,
  enter: 0.8,
  hero: 1.4,
} as const;

export const EASE = {
  out: "power3.out",
  soft: "sine.inOut",
} as const;

export const REDUCED = "(prefers-reduced-motion: reduce)";
export const FULL = "(prefers-reduced-motion: no-preference)";

export { gsap, ScrollTrigger, useGSAP };
