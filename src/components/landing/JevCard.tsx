import { ArrowUpRight, Ban, Binary, Coins, ListChecks, type LucideIcon } from "lucide-react";
import { TypeSafeLockup, TypeSafeMark } from "./TypeSafeMark";
import { USD_PER_INPUT_TOKEN } from "@/lib/ai/triage";
import { Envelope, Floor, FlyingLetter, Patterns, Wire, fit, ink, iso, path, poly, viewBox, type Pt } from "./iso";
import { Belt, Tower } from "./parts";

/**
 * Jev as a machine. A letter no rule knows rides the belt into the sorter, and a ticket comes out of the slot on its
 * side; the next figure is that ticket, read out. Under the machine hangs its nameplate: what Jev does and what it
 * costs, as label and value rows (Camber labels, mono values), riveted at the corners.
 */
const ROWS: { icon: LucideIcon; label: string; value: string }[] = [
  { icon: Ban, label: "Writes text", value: "Never" },
  { icon: Binary, label: "Answers", value: "A typed probability" },
  { icon: ListChecks, label: "Per email", value: "5 questions from metadata" },
  { icon: Coins, label: "Costs", value: `$${(USD_PER_INPUT_TOKEN * 1_000_000).toFixed(3)} per million tokens` },
];

const HALF = 42, TALL = 116, BELT_END = 128, SLOT_Z = 64;

function Machine() {
  const prefix = "jev";
  const belt = path([iso(0, BELT_END - 8, 9), iso(0, HALF + 2, 9)]);
  // The ticket hangs from the slot on the near right face: paper in that face's plane, torn along its bottom.
  const tv0 = -18, tv1 = 18, tz1 = SLOT_Z - 2, tz0 = SLOT_Z - 46;
  const teeth: Pt[] = [];
  for (let i = 0, n = 6; i <= n; i++) teeth.push(iso(HALF + 2, tv1 - ((tv1 - tv0) * i) / n, tz0 + (i % 2 ? -3.5 : 0)));
  const ticket = [iso(HALF + 2, tv0, tz1), iso(HALF + 2, tv1, tz1), ...teeth];
  const rows = [0, 1, 2, 3].map((k) => path([iso(HALF + 2, tv1 - 5, tz1 - 9 - k * 7), iso(HALF + 2, tv1 - 5 - (k === 0 ? 14 : 24), tz1 - 9 - k * 7)]));
  const box = fit([
    iso(-HALF - 18, -HALF - 18), iso(HALF + 18, -HALF - 18), iso(HALF + 18, BELT_END + 20), iso(-HALF - 18, BELT_END + 20),
    iso(-HALF, -HALF, TALL), iso(HALF, -HALF, TALL), iso(-HALF, HALF, TALL),
  ], 10);
  return (
    <svg viewBox={viewBox(box)} className="block h-auto w-full overflow-visible" role="img" aria-label="The JEV sorter: a letter from a sender no rule knows rides the belt in, and a printed ticket hangs from the slot on its side.">
      <Patterns prefix={prefix} />
      <Floor prefix={prefix} u0={-HALF - 18} v0={-HALF - 18} u1={HALF + 18} v1={BELT_END + 20} radius={14} />
      <Tower cu={0} cv={0} half={HALF} h={TALL}>
        <polygon points={poly([iso(-16, HALF, 14), iso(16, HALF, 14), iso(16, HALF, 0), iso(-16, HALF, 0)])} style={{ fill: "var(--page)", stroke: ink(70) }} strokeWidth={1} />
        <path d={path([iso(HALF, tv0 - 3, SLOT_Z), iso(HALF, tv1 + 3, SLOT_Z)])} style={{ fill: "none", stroke: "var(--page)" }} strokeWidth={3} strokeLinecap="round" />
      </Tower>
      <polygon points={poly(ticket)} style={{ fill: "var(--panel)", stroke: ink(80) }} strokeWidth={1.2} strokeLinejoin="round" />
      {rows.map((d) => <path key={d} d={d} style={{ fill: "none", stroke: ink(45) }} strokeWidth={1.4} strokeLinecap="round" />)}
      <Belt from={[0, HALF + 2]} to={[0, BELT_END]} />
      <Wire d={belt} />
      <Envelope u={-15} v={BELT_END - 26} z={9} weight={1.25} />
      <FlyingLetter d={belt} dur="3.6s" />
    </svg>
  );
}

export function JevCard() {
  return (
    <div className="min-w-0">
      <div className="mx-auto max-w-[420px] px-4"><Machine /></div>
      <div className="paper relative mt-8 px-6 py-6 lg:px-8 lg:py-7">
        {["left-2.5 top-2.5", "right-2.5 top-2.5", "bottom-2.5 left-2.5", "bottom-2.5 right-2.5"].map((at) => (
          <i key={at} className={`absolute ${at} size-[7px] rounded-full border border-ink bg-panel`} aria-hidden="true" />
        ))}
        <div className="flex items-center gap-4">
          <span className="tile tile--lg tile--ink" aria-hidden="true"><TypeSafeMark size={30} /></span>
          <span className="display text-[clamp(34px,3vw,44px)] leading-none">Jev</span>
        </div>
        <dl className="rows m-0 mt-6 border-y border-line">
          {ROWS.map(({ icon: Icon, label, value }) => (
            <div key={label} className="grid grid-cols-[130px_minmax(0,1fr)] items-center gap-4 py-3.5 text-[14.5px]">
              <dt className="flex items-center gap-2.5 text-muted"><Icon size={15} className="shrink-0" aria-hidden="true" />{label}</dt>
              <dd className="m-0 font-mono text-[13.5px]">{value}</dd>
            </div>
          ))}
        </dl>
        <div className="flex flex-wrap items-center justify-between gap-3 pt-5 text-[14px]">
          <a href="https://typesafe.ai" target="_blank" rel="noreferrer" className="inline-flex text-ink" aria-label="TypeSafe AI"><TypeSafeLockup height={16} /></a>
          <a href="https://docs.typesafe.ai/concepts/system-one" target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 font-medium text-ink no-underline hover:underline">How System One works <ArrowUpRight size={14} aria-hidden="true" /></a>
        </div>
      </div>
    </div>
  );
}
