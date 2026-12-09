import { Archive, AtSign, CalendarDays, Check, Search, Tag, Undo2, type LucideIcon } from "lucide-react";
import { Connector } from "./iso";
import { Brand, type BrandId } from "./Brand";

/*
 * One search, in one panel: the words typed, the parts the compiler found and the Gmail query it wrote, then the
 * results after Jev reranks them. Numbers first: how many, how many unread, how relevant.
 */
const QUERY = 'label:"Receipts" from:uber.com newer_than:30d';
const PARTS: { icon: LucideIcon; text: string }[] = [
  { icon: Tag, text: "Category: Receipts" },
  { icon: AtSign, text: "Sender: uber.com" },
  { icon: CalendarDays, text: "Window: 30 days" },
];
type Result = { mark: BrandId; from: string; subject: string; when: string; score: number; unread: boolean };
const RESULTS: Result[] = [
  { mark: "uber", from: "Uber Receipts", subject: "Your Tuesday morning trip with Uber", when: "Sep 3", score: 0.96, unread: true },
  { mark: "ubereats", from: "Uber Eats", subject: "Your order from Saigon Sandwich is complete", when: "Aug 28", score: 0.91, unread: true },
  { mark: "uber", from: "Uber Receipts", subject: "Your Friday evening trip with Uber", when: "Aug 14", score: 0.88, unread: false },
];
const unread = RESULTS.filter((r) => r.unread).length;

export function SearchDiagram() {
  return (
    <figure className="panel m-0 grid items-center gap-2 lg:grid-cols-[minmax(0,1fr)_136px_minmax(0,1.25fr)] lg:gap-0 lg:p-8" aria-label="A natural-language search compiled into a Gmail query, then run and reranked by Jev: three results, two unread">
      <div className="min-w-0">
        <div className="flex h-12 items-center gap-3 rounded-[var(--r-control)] border border-ink bg-panel px-3.5">
          <Search size={18} className="shrink-0" aria-hidden="true" />
          <span className="min-w-0 flex-1 truncate text-[16px] font-semibold">Receipts from Uber last month</span>
          <span className="kbd hidden shrink-0 sm:inline-flex">Enter</span>
        </div>
        <Connector label="Compile" />
        <div className="flex flex-wrap gap-2">
          {PARTS.map(({ icon: Icon, text }) => <span key={text} className="chip h-7 gap-1.5 px-2.5 text-[13px] text-ink"><Icon size={13} aria-hidden="true" />{text}</span>)}
        </div>
        <pre className="mono m-0 mt-3 whitespace-pre-wrap break-words rounded-[var(--r-control)] bg-panel px-3.5 py-3 text-[13.5px] leading-relaxed">{QUERY}</pre>
      </div>
      <Connector label="Run, then rerank with Jev" across />
      <div className="min-w-0">
        <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 pb-3">
          <span className="display text-[clamp(24px,2.4vw,32px)] leading-none"><span className="num">{RESULTS.length}</span> results <span className="text-muted">· <span className="num">{unread}</span> unread</span></span>
          <span className="text-[13px] text-muted">Relevance from Jev</span>
        </div>
        <ul className="rows m-0 list-none border-y border-line p-0">
          {RESULTS.map((r) => (
            <li key={r.subject} className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-x-3 py-3 sm:grid-cols-[auto_auto_minmax(0,1fr)_auto]">
              <span className="hidden size-4 shrink-0 place-items-center rounded-[4px] bg-ink text-page sm:grid" aria-hidden="true"><Check size={12} strokeWidth={3} /></span>
              <span className="tile tile--sm tile--mark"><Brand id={r.mark} size={18} /></span>
              <span className="min-w-0">
                <span className="flex items-center gap-2">
                  {r.unread ? <i className="size-1.5 shrink-0 rounded-full bg-ink" role="img" aria-label="unread" /> : null}
                  <span className={`truncate text-[14.5px] leading-tight ${r.unread ? "font-semibold" : "font-medium"}`}>{r.from}</span>
                  <span className="mono hidden shrink-0 text-[12px] text-muted sm:inline">{r.when}</span>
                </span>
                <span className="block truncate text-[13.5px] text-muted">{r.subject}</span>
              </span>
              <span className="flex shrink-0 items-center gap-2.5" title={`Relevance ${r.score.toFixed(2)}`}>
                <span className="meter hidden w-16 sm:block"><i style={{ width: `${r.score * 100}%` }} /></span>
                <span className="mono w-9 text-right text-[13px] font-bold">{r.score.toFixed(2)}</span>
              </span>
            </li>
          ))}
        </ul>
        <div className="flex flex-wrap items-center gap-2 pt-3">
          <span className="text-[13px] text-muted">{RESULTS.length} selected</span>
          <span className="ml-auto flex flex-wrap gap-1.5" aria-hidden="true">
            <span className="btn btn-sm"><Archive size={14} />Archive</span>
            <span className="btn btn-sm"><Tag size={14} />Label</span>
            <span className="btn btn-sm"><Undo2 size={14} />Undo</span>
          </span>
        </div>
      </div>
    </figure>
  );
}
