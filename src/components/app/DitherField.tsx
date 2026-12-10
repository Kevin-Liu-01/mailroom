"use client";
import { useEffect, useRef } from "react";

/** Bayer's 4×4 ordered-dither thresholds: a dot lights once the band's strength passes its cell's threshold. */
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map((n) => (n + 0.5) / 16);
/** The dot screen's pitch, the same 8px as `.dither` in globals.css, so every lit dot sits on a dot of the screen. */
const PITCH = 8;
/** One pass of the band across the field. */
const PASS_MS = 2400;
/** Where the band rests under reduced motion, as a share of one pass. */
const STILL = 0.46;

/**
 * The site's dot screen at work, for a wait: a band of ink sweeps across the screen, dithered with Bayer's matrix, so
 * its leading edge is dense and its tail thins out in the print screen's cross-hatched steps. The screen itself is
 * CSS and paints with the page; the band is one canvas that runs only while the field is on screen and the tab is
 * visible, and that holds still under reduced motion. The box takes its size from `className` and never changes it.
 */
export function DitherField({ label, className = "" }: { label: string; className?: string }) {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    const reduce = matchMedia("(prefers-reduced-motion: reduce)");
    const t0 = performance.now();
    let w = 0, h = 0, ink = "", frame = 0, onScreen = true;

    const fit = () => {
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      w = canvas.clientWidth; h = canvas.clientHeight;
      canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    // The canvas's own color is the ink (globals.css), so both themes come from the tokens.
    const tone = () => { ink = getComputedStyle(canvas).color; };

    const draw = (phase: number) => {
      ctx.clearRect(0, 0, w, h);
      // The band: a sharp leading edge and a long tail, leaning so it reads as a sweep. A dot lights while the band's
      // strength passes the smallest threshold, 1/32, so within 1.86 lead ahead of the head and 1.86 tail behind it.
      // Each pass starts with the whole band left of the field and ends with it right of the field, so the loop
      // restarts on an empty field and never pops.
      const lead = 22, tail = Math.max(120, w * 0.16);
      const from = -(2 * lead + h / 8), to = w + 1.9 * tail + h / 8;
      const head = from + phase * (to - from);
      ctx.fillStyle = ink;
      ctx.beginPath();
      for (let j = 0, rows = Math.ceil(h / PITCH); j < rows; j++) {
        const y = j * PITCH + PITCH / 2;
        const lean = (h / 2 - y) * 0.25;
        for (let i = 0, cols = Math.ceil(w / PITCH); i < cols; i++) {
          const x = i * PITCH + PITCH / 2;
          const d = x - head - lean;
          const s = d > 0 ? Math.exp(-((d / lead) ** 2)) : Math.exp(-((d / tail) ** 2));
          if (s <= BAYER[((j & 3) << 2) | (i & 3)]) continue;
          // Halftone on top of the dither: the stronger the band, the larger the dot.
          const r = 0.9 + 1.3 * s;
          ctx.moveTo(x + r, y);
          ctx.arc(x, y, r, 0, Math.PI * 2);
        }
      }
      ctx.fill();
    };

    const tick = (now: number) => {
      draw(((now - t0) / PASS_MS) % 1);
      frame = requestAnimationFrame(tick);
    };
    const run = () => {
      cancelAnimationFrame(frame);
      if (reduce.matches) draw(STILL);
      else if (onScreen && !document.hidden) frame = requestAnimationFrame(tick);
    };

    fit(); tone(); run();
    const resized = new ResizeObserver(() => { fit(); if (reduce.matches) draw(STILL); });
    resized.observe(canvas);
    const seen = new IntersectionObserver(([e]) => { onScreen = e.isIntersecting; run(); });
    seen.observe(canvas);
    const retheme = () => { tone(); if (reduce.matches) draw(STILL); };
    window.addEventListener("mailroom-theme", retheme);
    document.addEventListener("visibilitychange", run);
    reduce.addEventListener("change", run);
    return () => {
      cancelAnimationFrame(frame);
      resized.disconnect(); seen.disconnect();
      window.removeEventListener("mailroom-theme", retheme);
      document.removeEventListener("visibilitychange", run);
      reduce.removeEventListener("change", run);
    };
  }, []);

  return (
    <div role="status" className={`dither-field ${className}`}>
      <canvas ref={ref} aria-hidden="true" />
      <span className="sr-only">{label}</span>
    </div>
  );
}
