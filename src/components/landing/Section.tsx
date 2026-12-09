import type { CSSProperties, ReactNode } from "react";
import type { LucideIcon } from "lucide-react";
import { CAMBER_SEMIBOLD, CAMBER_FALLBACK_EM } from "./type-metrics";

export type Voice = "camber" | "mono";

/** How wide a line runs, in em: Camber from its measured advances, Berkeley Mono at 0.6em a character, plus tracking. */
export function emWidth(text: string, voice: Voice = "camber", tracking = 0): number {
  const glyphs = voice === "mono" ? text.length * 0.6 : [...text].reduce((w, ch) => w + (CAMBER_SEMIBOLD[ch] ?? CAMBER_FALLBACK_EM), 0);
  return glyphs + tracking * text.length;
}

/**
 * A heading that stays on one line at any width. The container's inline size sets the type size, scaled by the
 * line's length, so a long line runs smaller and a short one runs huge. Pass `em` when the children mix
 * typefaces or carry an icon; otherwise the width is measured from `text` in the chosen voice. `fill` is the share of
 * the width the line may take, in percent. Pass `label` when the children split a word into letters: Chrome reads
 * letters set as inline blocks one by one.
 */
export function FitLine({ as: Tag = "h2", text, em, voice = "camber", min = 17, max = 72, fill = 96, label, className = "", children }: {
  as?: "h1" | "h2"; text?: string; em?: number; voice?: Voice; min?: number; max?: number; fill?: number; label?: string; className?: string; children?: ReactNode;
}) {
  const width = em ?? emWidth(text ?? "", voice);
  const fontSize = `clamp(${min}px, ${(fill / Math.max(width, 1)).toFixed(2)}cqw, ${max}px)`;
  return (
    <div className="w-full min-w-0" style={{ containerType: "inline-size" } as CSSProperties}>
      <Tag aria-label={label} className={`m-0 leading-none ${voice === "mono" ? "font-mono" : ""} ${className}`} style={{ fontSize, whiteSpace: "nowrap", textWrap: "nowrap" } as CSSProperties}>{children ?? text}</Tag>
    </div>
  );
}

/**
 * A figure in Berkeley Mono at display size. A mono period sits in a full cell, so at this size it reads as a gap;
 * pulling the cell in on both sides sets it as close to its digits as the digits sit to each other.
 */
export function Figure({ value }: { value: string }) {
  const dot = value.indexOf(".");
  if (dot < 0) return <>{value}</>;
  return <>{value.slice(0, dot)}<span className="mx-[-.13em]">.</span>{value.slice(dot + 1)}</>;
}

/**
 * A landing section: its icon on a plate, a one-line heading sized to the width it has, at most one short sentence,
 * then its one figure.
 */
export function Section({ id, icon: Icon, title, lede, children }: { id: string; icon: LucideIcon; title: string; lede?: ReactNode; children: ReactNode }) {
  return (
    <section id={id} className="column section">
      <span className="tile mb-6 size-12" aria-hidden="true"><Icon size={24} /></span>
      <FitLine as="h2" text={title} />
      {lede ? <p className="mt-4 max-w-[60ch] text-[clamp(17px,1.4vw,20px)] leading-snug text-muted">{lede}</p> : null}
      <div className="mt-10 lg:mt-12">{children}</div>
    </section>
  );
}
