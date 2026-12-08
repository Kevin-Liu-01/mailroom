import { ArrowUpRight } from "lucide-react";
import { TypeSafeLockup, TypeSafeMark } from "./TypeSafeMark";
import { USD_PER_INPUT_TOKEN } from "@/lib/ai/triage";

/**
 * Who Jev is, as a spec sheet: the maker's mark beside the name in display type, four facts as label and value rows
 * (Camber labels, mono values), and two quiet links. No paragraph.
 */
const ROWS: { label: string; value: string }[] = [
  { label: "Writes text", value: "Never" },
  { label: "Answers", value: "A typed probability" },
  { label: "Per email", value: "5 questions from metadata" },
  { label: "Costs", value: `$${(USD_PER_INPUT_TOKEN * 1_000_000).toFixed(3)} per million tokens` },
];

export function JevCard() {
  return (
    <div className="panel lg:p-8">
      <div className="flex items-center gap-3.5">
        <TypeSafeMark size={34} />
        <span className="display text-[clamp(34px,3vw,44px)] leading-none">Jev</span>
      </div>
      <dl className="rows m-0 mt-7 border-y border-line">
        {ROWS.map(({ label, value }) => (
          <div key={label} className="grid grid-cols-[104px_minmax(0,1fr)] items-baseline gap-4 py-3.5 text-[14.5px]">
            <dt className="text-muted">{label}</dt>
            <dd className="m-0 font-mono text-[13.5px]">{value}</dd>
          </div>
        ))}
      </dl>
      <div className="flex flex-wrap items-center justify-between gap-3 pt-6 text-[14px]">
        <a href="https://typesafe.ai" target="_blank" rel="noreferrer" className="inline-flex text-ink" aria-label="TypeSafe AI"><TypeSafeLockup height={16} /></a>
        <a href="https://docs.typesafe.ai/concepts/system-one" target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 font-medium text-ink no-underline hover:underline">How System One works <ArrowUpRight size={14} aria-hidden="true" /></a>
      </div>
    </div>
  );
}
