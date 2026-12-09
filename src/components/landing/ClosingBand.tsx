import type { CSSProperties, ReactNode } from "react";
import { ArrowUpRight } from "lucide-react";
import { BrandMark } from "@/components/BrandMark";
import { FitLine } from "@/components/landing/Section";

// The band inverts the page, edge to edge. Swapping the ink and page tokens keeps every control readable in both themes.
const outer = { "--band-ink": "var(--ink)", "--band-page": "var(--page)" } as CSSProperties;
const inner = {
  background: "var(--band-ink)",
  color: "var(--band-page)",
  "--ink": "var(--band-page)",
  "--page": "var(--band-ink)",
  "--panel": "var(--band-ink)",
  "--surface": "color-mix(in srgb, var(--band-page) 10%, var(--band-ink))",
  "--line": "color-mix(in srgb, var(--band-page) 18%, var(--band-ink))",
  "--edge": "color-mix(in srgb, var(--band-page) 40%, var(--band-ink))",
  "--soft": "color-mix(in srgb, var(--band-page) 12%, transparent)",
  "--muted": "color-mix(in srgb, var(--band-page) 68%, var(--band-ink))",
  "--action-hover": "color-mix(in srgb, var(--band-page) 86%, var(--band-ink))",
} as CSSProperties;

export function ClosingBand({ cta }: { cta: ReactNode }) {
  return (
    <div style={outer}>
      <section id="connect" className="relative" style={inner}>
        <div className="dither dither--center" aria-hidden="true" />
        <div className="column section relative flex flex-col items-center text-center">
          <BrandMark size={56} />
          <FitLine as="h2" text="Preview your first run." max={72} className="mt-8 text-center" />
          <p className="m-0 mt-5 max-w-[520px] text-[17px] leading-snug text-muted">Nothing changes until you press Apply. Every change after that has a receipt and an undo.</p>
          <div className="mt-8 flex flex-wrap justify-center gap-3">
            {cta}
            <a href="https://github.com/Kevin-Liu-01/mailroom" className="btn btn-lg" target="_blank" rel="noreferrer">Read the Source <ArrowUpRight size={18} aria-hidden="true" /></a>
          </div>
        </div>
      </section>
    </div>
  );
}
