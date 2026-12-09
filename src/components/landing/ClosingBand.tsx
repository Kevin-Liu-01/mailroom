import type { CSSProperties, ReactNode } from "react";
import { ArrowUpRight, Play, Undo2 } from "lucide-react";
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

// The run the landing follows from end to end: the same counts as the receipt the printer writes in the run diagram.
const RUN: [plan: string, done: string, n: number][] = [["Label", "Labeled", 212], ["Archive", "Archived", 96], ["Trash", "Trashed", 14]];
const TOTAL = RUN.reduce((sum, [, , n]) => sum + n, 0);

/** A slip of paper with its name on a plate, a column of counts, and the changed total under a double rule. */
function Slip({ name, rows, changed, torn = false, children }: { name: string; rows: [string, number][]; changed: number; torn?: boolean; children?: ReactNode }) {
  return (
    <div className={`paper min-w-0 px-3 pb-3 pt-3 text-left sm:px-4 sm:pb-4 sm:pt-4 ${torn ? "paper--torn" : ""}`}>
      <span className="plate">{name}</span>
      <dl className="m-0 mt-3 font-mono text-[12.5px] leading-[1.85] sm:text-[13.5px]">
        {rows.map(([k, n]) => (
          <div key={k} className="flex justify-between gap-3"><dt>{k}</dt><dd className="m-0 font-bold">{n}</dd></div>
        ))}
        <div className="mt-1.5 flex justify-between gap-3 border-t-[3px] border-double border-edge pt-1"><dt>Changed</dt><dd className="m-0 font-bold">{changed}</dd></div>
      </dl>
      {children}
    </div>
  );
}

export function ClosingBand({ cta }: { cta: ReactNode }) {
  return (
    <div style={outer}>
      <section id="connect" className="relative" style={inner}>
        <div className="dither dither--center" aria-hidden="true" />
        <div className="column section relative flex flex-col items-center text-center">
          <BrandMark size={56} />
          <FitLine as="h2" text="Preview your first run." max={72} className="mt-8 text-center" />
          <p className="m-0 mt-5 max-w-[520px] text-[17px] leading-snug text-muted">Nothing changes until you press Apply. Every change after that has a receipt and an undo.</p>
          <figure
            className="m-0 mt-10 grid w-full max-w-[560px] grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-2.5 sm:gap-4"
            aria-label={`A preview counts ${RUN.map(([plan, , n]) => `${n} to ${plan.toLowerCase()}`).join(", ")} and changes nothing. Apply carries out the same plan, and run 0142's receipt shows ${TOTAL} changed, with an Undo key.`}
          >
            <Slip name="Preview" rows={RUN.map(([plan, , n]) => [plan, n])} changed={0} />
            <div className="flex flex-col items-center gap-2" aria-hidden="true">
              <span className="plate plate--paper gap-1.5"><Play size={11} strokeWidth={2.6} />Apply</span>
              <svg width="52" height="12" viewBox="0 0 52 12" className="block overflow-visible">
                <path className="wire" d="M1 6 H49 M43.5 2 L49.5 6 L43.5 10" />
              </svg>
            </div>
            <Slip name="Run 0142" rows={RUN.map(([, done, n]) => [done, n])} changed={TOTAL} torn>
              <div className="mt-3 flex justify-end">
                <span className="plate plate--paper gap-1.5"><Undo2 size={12} strokeWidth={2.6} aria-hidden="true" />Undo</span>
              </div>
            </Slip>
          </figure>
          <div className="mt-10 flex flex-wrap justify-center gap-3">
            {cta}
            <a href="https://github.com/Kevin-Liu-01/mailroom" className="btn btn-lg" target="_blank" rel="noreferrer">Read the Source <ArrowUpRight size={18} aria-hidden="true" /></a>
          </div>
        </div>
      </section>
    </div>
  );
}
