import { Check, Landmark, Shield, Trash2, Undo2, type LucideIcon } from "lucide-react";
import { Brand, Person, type BrandId } from "./Brand";

/*
 * The Senders table, four rows of it: who sends, how much, how much of it you open, what Jev thinks, and the verdict
 * you click. Trash is one verdict among three, never the default look. The figure on top is what the verdicts free up.
 */
type Verdict = "trash" | "keep" | "protect";
type Row = { mark: BrandId | { initials: string }; name: string; domain: string; kind: string; messages: number; unread: number; disposable: number; verdict: Verdict };

const ROWS: Row[] = [
  { mark: "target", name: "Target", domain: "em.target.com", kind: "Promotions, three a week", messages: 214, unread: 1, disposable: 0.96, verdict: "trash" },
  { mark: "linkedin", name: "LinkedIn", domain: "news.linkedin.com", kind: "Social digests", messages: 168, unread: 0.97, disposable: 0.91, verdict: "trash" },
  { mark: "chase", name: "Chase", domain: "chase.com", kind: "Statements and alerts", messages: 42, unread: 0.12, disposable: 0.08, verdict: "keep" },
  { mark: { initials: "MK" }, name: "Maria K.", domain: "maria.k@gmail.com", kind: "A person who writes to you", messages: 19, unread: 0, disposable: 0.02, verdict: "protect" },
];

const VERDICTS: Record<Verdict, { label: string; icon: LucideIcon }> = {
  trash: { label: "Trash after 30 days", icon: Trash2 },
  keep: { label: "Keep", icon: Landmark },
  protect: { label: "Protect", icon: Shield },
};

const total = ROWS.reduce((n, r) => n + r.messages, 0);
const reclaimable = ROWS.filter((r) => r.verdict === "trash").reduce((n, r) => n + r.messages, 0);
const rules = ROWS.filter((r) => r.verdict === "trash").length;
const pct = (n: number) => `${Math.round(n * 100)}%`;

// One template for the header row and every sender row, so the columns line up like a table. The verdict column is a
// fixed width, as wide as the longest chip, because an auto column sizes to each row's own chip and breaks the line-up.
const COLS = "md:grid-cols-[minmax(180px,1.6fr)_56px_minmax(96px,1fr)_minmax(96px,1fr)_10rem]";
// Narrow screens read "96% disposable" then the meter; the table reads the meter, then the label under it.
const stat = "grid grid-cols-[112px_minmax(0,1fr)] items-center gap-x-3 md:flex md:flex-col-reverse md:items-stretch md:gap-1.5";

export function TrashDiagram() {
  return (
    <figure className="panel m-0 lg:p-8" aria-label="The senders table: four senders with volume, unread share, the disposable probability from Jev, and a verdict for each">
      <div className="flex flex-wrap items-end justify-between gap-x-8 gap-y-3 pb-5">
        <div>
          <div className="num text-[clamp(44px,5vw,72px)] leading-none">{reclaimable}</div>
          <div className="mt-2 text-[15px] text-muted">Reclaimable</div>
        </div>
        <span className="text-[13px] text-muted"><b className="mono text-ink">{total}</b> messages · Last 90 days</span>
      </div>
      <div className={`hidden border-t border-line pb-2 pt-3 text-[12px] text-muted md:grid md:gap-x-5 ${COLS}`} aria-hidden="true">
        <span>Sender</span><span className="text-right">Msgs</span><span>Unread</span><span>Jev&apos;s score</span><span>Verdict</span>
      </div>
      <ul className="rows m-0 list-none border-y border-line p-0">
        {ROWS.map((r) => {
          const v = VERDICTS[r.verdict];
          return (
          <li key={r.domain} className={`grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-2.5 py-4 md:gap-x-5 ${COLS}`}>
            <span className="order-1 col-span-2 flex min-w-0 items-center gap-3.5 md:order-none md:col-span-1">
              <span className="tile tile--mark">{typeof r.mark === "string" ? <Brand id={r.mark} size={20} /> : <Person initials={r.mark.initials} size={26} />}</span>
              <span className="min-w-0">
                <span className="block truncate text-[14.5px] font-semibold leading-tight">{r.name}</span>
                <span className="mono block truncate text-[12px] leading-snug text-muted">{r.domain}</span>
                <span className="block truncate text-[12.5px] leading-snug text-muted">{r.kind}</span>
              </span>
            </span>
            <span className={`chip order-2 justify-self-start md:order-last ${r.verdict === "trash" ? "chip--ink" : "text-ink"}`}><v.icon size={13} aria-hidden="true" />{v.label}</span>
            <span className="order-3 justify-self-end text-[12.5px] text-muted md:order-none md:justify-self-stretch md:text-right"><b className="mono text-[14px] text-ink">{r.messages}</b> <span className="md:hidden">msgs</span></span>
            <span className="order-4 col-span-2 grid gap-y-2 md:contents">
              <span className={stat} title={`${pct(r.unread)} unread`}>
                <span className="mono whitespace-nowrap text-[11.5px] text-muted">{pct(r.unread)} unread</span>
                <span className="meter meter--quiet"><i style={{ width: `${Math.max(r.unread * 100, 2)}%` }} /></span>
              </span>
              <span className={stat} title={`Jev rates it ${pct(r.disposable)} disposable`}>
                <span className="mono whitespace-nowrap text-[11.5px] text-muted">{pct(r.disposable)} disposable</span>
                <span className="meter"><i style={{ width: `${Math.max(r.disposable * 100, 2)}%` }} /></span>
              </span>
            </span>
          </li>
          );
        })}
      </ul>
      <div className="flex flex-wrap items-center gap-2 pt-4">
        <span className="btn-primary btn-sm" aria-hidden="true"><Check size={14} />Apply {rules} Rules</span>
        <span className="btn btn-sm" aria-hidden="true"><Undo2 size={14} />Undo</span>
        <span className="text-[13px] leading-snug text-muted sm:ml-auto">Nothing changes until you click Apply, and Trash keeps mail for 30 days.</span>
      </div>
    </figure>
  );
}
