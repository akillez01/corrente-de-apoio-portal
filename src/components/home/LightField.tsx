"use client";

import { useEffect, useRef } from "react";

// "Luz fluente": pontos de luz dourada que sobem devagar atrás do conteúdo,
// cintilam e balançam, como vaga-lumes na mata. Respondem à rolagem
// (sobem um pouco mais rápido) e brilham mais perto do ponteiro.
// Canvas do tamanho da tela, preso no topo enquanto a página rola, sem
// eventos de ponteiro e pausado com a aba oculta.
// Com prefers-reduced-motion, os pontos são desenhados uma vez e ficam parados.

type Mote = {
  x: number;
  y: number;
  r: number;
  speed: number;
  sway: number;
  phase: number;
  twinkle: number;
  alpha: number;
};

const GOLD = "201, 151, 58"; // #C9973A

export function LightField({ className = "" }: { className?: string }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;

    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let width = 0;
    let height = 0;
    let motes: Mote[] = [];
    let raf = 0;
    let last = performance.now();
    let scrollBoost = 0;
    let lastScroll = window.scrollY;
    const pointer = { x: -9999, y: -9999 };

    const spawn = (anywhere: boolean): Mote => ({
      x: Math.random() * width,
      y: anywhere ? Math.random() * height : height + 10,
      r: 1.4 + Math.random() * 3,
      speed: 6 + Math.random() * 14, // px por segundo
      sway: 6 + Math.random() * 18,
      phase: Math.random() * Math.PI * 2,
      twinkle: 0.6 + Math.random() * 1.4,
      alpha: 0.28 + Math.random() * 0.42,
    });

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = window.innerWidth;
      height = window.innerHeight;
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const count = Math.round(Math.min(90, Math.max(28, (width * height) / 19000)));
      motes = Array.from({ length: count }, () => spawn(true));
    };

    const draw = (t: number) => {
      ctx.clearRect(0, 0, width, height);
      for (const m of motes) {
        const sx = m.x + Math.sin(t * 0.0004 * m.twinkle + m.phase) * m.sway;
        const flicker = 0.55 + 0.45 * Math.sin(t * 0.0012 * m.twinkle + m.phase);
        const dx = sx - pointer.x;
        const dy = m.y - pointer.y;
        const near = Math.max(0, 1 - Math.hypot(dx, dy) / 160);
        const a = Math.min(0.9, m.alpha * flicker + near * 0.45);
        // halo suave + núcleo
        ctx.beginPath();
        ctx.fillStyle = `rgba(${GOLD}, ${a * 0.22})`;
        ctx.arc(sx, m.y, m.r * 3.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.beginPath();
        ctx.fillStyle = `rgba(${GOLD}, ${a})`;
        ctx.arc(sx, m.y, m.r + near * 1.2, 0, Math.PI * 2);
        ctx.fill();
      }
    };

    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      const y = window.scrollY;
      scrollBoost = scrollBoost * 0.92 + Math.min(80, Math.abs(y - lastScroll)) * 0.08;
      lastScroll = y;
      for (let i = 0; i < motes.length; i++) {
        const m = motes[i];
        m.y -= (m.speed + scrollBoost * 6) * dt;
        if (m.y < -12) motes[i] = spawn(false);
      }
      draw(now);
      raf = requestAnimationFrame(tick);
    };

    const onPointer = (e: PointerEvent) => {
      pointer.x = e.clientX;
      pointer.y = e.clientY;
    };
    const onLeave = () => {
      pointer.x = pointer.y = -9999;
    };
    const onVisibility = () => {
      cancelAnimationFrame(raf);
      if (!document.hidden && !reduced) {
        last = performance.now();
        raf = requestAnimationFrame(tick);
      }
    };

    resize();
    window.addEventListener("resize", resize);
    if (reduced) {
      draw(0);
    } else {
      window.addEventListener("pointermove", onPointer, { passive: true });
      document.addEventListener("pointerleave", onLeave);
      document.addEventListener("visibilitychange", onVisibility);
      raf = requestAnimationFrame(tick);
    }

    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("resize", resize);
      window.removeEventListener("pointermove", onPointer);
      document.removeEventListener("pointerleave", onLeave);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, []);

  return (
    // A camada ocupa o <main> e recorta o que passa dele (overflow: clip não
    // cria contêiner de rolagem, então o canvas sticky acompanha a tela).
    <div aria-hidden="true" className={`pointer-events-none absolute inset-0 overflow-clip ${className}`}>
      <canvas ref={canvasRef} className="sticky top-0 block" />
    </div>
  );
}
