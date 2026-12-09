import { USD_PER_INPUT_TOKEN } from "@/lib/ai/triage";
import { Person } from "./Brand";
import { Letter } from "./paper";

/*
 * One typed judgment, as what goes into the sorter and what comes out. In goes a letter from a sender no rule knows,
 * read from its metadata only. Out comes a ticket torn off the roll: the category as a distribution, each of the four
 * yes-or-no questions as a probability with the policy's threshold drawn through it, what Mailroom does, and the cost.
 */
const EMAIL = {
  from: "Coastal Recruiting",
  address: "talent@coastalrecruiting.com",
  subject: "Senior Frontend role - remote",
  snippet: "Your GitHub caught our eye. We are hiring a remote Senior Frontend Engineer.",
  headers: ["List-Unsubscribe: yes", "Precedence: bulk", "tab: Primary"],
};
const CHOICE: [string, number][] = [
  ["Recruiting", 0.88],
  ["Work", 0.06],
  ["Marketing & Deals", 0.03],
  ["Social Media", 0.02],
];
type Noul = { q: string; p: number; t: number | null; note: string };
const NOULS: Noul[] = [
  { q: "Automated?", p: 0.93, t: 0.85, note: "Past 0.85, so Mailroom archives it out of Primary." },
  { q: "Needs action?", p: 0.21, t: 0.7, note: "Below 0.70, so it gets no Action Needed label." },
  { q: "Time-sensitive?", p: 0.34, t: null, note: "It has no threshold and only shows on the dashboard." },
  { q: "Disposable?", p: 0.67, t: 0.8, note: "Below 0.80, so the trash scan leaves it." },
];
// Measured on real mail: a state plus four questions runs 1,188 to 1,224 input tokens.
const TOKENS = 1224;
const cost = `$${(TOKENS * USD_PER_INPUT_TOKEN).toFixed(5)}`;

/** A probability as a bar, with the policy's threshold as a tick when it has one. The tick sits outside the track so it never hides under the fill. */
function Meter({ value, threshold, height = 6 }: { value: number; threshold?: number | null; height?: number }) {
  return (
    <span className="relative block w-full">
      <span className="meter" style={{ height }}><i style={{ width: `${value * 100}%` }} /></span>
      {threshold != null ? <b aria-hidden="true" style={{ position: "absolute", top: -4, bottom: -4, left: `calc(${threshold * 100}% - 1px)`, width: 2, borderRadius: 1, background: "var(--ink)" }} /> : null}
    </span>
  );
}

const row = "grid grid-cols-[minmax(0,1fr)_2.5rem] items-center gap-x-3 gap-y-1 sm:grid-cols-[136px_minmax(0,1fr)_2.5rem]";
const block = "border-t border-dashed border-line py-5";
const head = "flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1 text-[13.5px]";

export function JudgmentCard() {
  return (
    <figure className="m-0" aria-label="One Jev judgment: a letter from Coastal Recruiting goes in, read from metadata only, and a ticket comes out with a category distribution, four probabilities against their thresholds, what Mailroom does and the cost">
      <Letter
        stamp={<Person initials="CR" size={28} />}
        from={EMAIL.from}
        address={EMAIL.address}
        subject={EMAIL.subject}
        snippet={EMAIL.snippet}
        date="Sep 9"
        unread
        top={<span className="plate plate--paper">Metadata only</span>}
      >
        <div className="mt-3 flex flex-wrap gap-1.5">
          {EMAIL.headers.map((h) => <span key={h} className="plate plate--quiet font-normal normal-case tracking-normal">{h}</span>)}
        </div>
      </Letter>
      <div className="flex flex-col items-center" aria-hidden="true">
        <i className="leader h-5" />
        <span className="plate">Jev</span>
        <i className="leader h-5" />
      </div>
      <div className="paper paper--torn px-5 pt-1 lg:px-7">
        <div className={block.replace("border-t border-dashed border-line ", "")}>
          <div className={head}>
            <span className="font-semibold">Category <span className="font-normal text-muted">· Choice, top 4 of 14</span></span>
            <span className="text-muted">Labeled at <b className="mono text-ink">0.60</b> or higher</span>
          </div>
          <ul className="m-0 mt-3 list-none space-y-2.5 p-0">
            {CHOICE.map(([label, p], i) => (
              <li key={label} className={row}>
                <span className={`truncate text-[13.5px] sm:order-1 ${i === 0 ? "font-semibold" : ""}`}>{label}</span>
                <span className={`mono text-right text-[12.5px] sm:order-3 ${i === 0 ? "font-bold" : "text-muted"}`}>{p.toFixed(2)}</span>
                <span className="col-span-2 sm:order-2 sm:col-span-1"><Meter value={p} height={i === 0 ? 10 : 6} /></span>
              </li>
            ))}
          </ul>
        </div>
        <div className={block}>
          <div className={head}>
            <span className="font-semibold">Four Nouls <span className="font-normal text-muted">· yes or no as a probability</span></span>
          </div>
          <ul className="m-0 mt-3 list-none space-y-3.5 p-0">
            {NOULS.map((n) => (
              <li key={n.q} className={row}>
                <span className="text-[13.5px] font-semibold sm:order-1">{n.q}</span>
                <span className="mono text-right text-[12.5px] font-bold sm:order-3">{n.p.toFixed(2)}</span>
                <span className="col-span-2 sm:order-2 sm:col-span-1"><Meter value={n.p} threshold={n.t} /></span>
                <span className="col-span-2 text-[12.5px] leading-snug text-muted sm:order-4 sm:col-span-3">{n.note}</span>
              </li>
            ))}
          </ul>
        </div>
        <div className={`${block} flex flex-wrap items-center gap-2 text-[13px]`}>
          <span className="plate">Recruiting</span>
          <span className="plate plate--paper">Archive</span>
          <span className="plate plate--quiet">No flag</span>
          <span className="ml-auto text-muted"><b className="mono text-ink">{TOKENS.toLocaleString("en-US")}</b> tokens · <b className="mono text-ink">{cost}</b></span>
        </div>
      </div>
    </figure>
  );
}
