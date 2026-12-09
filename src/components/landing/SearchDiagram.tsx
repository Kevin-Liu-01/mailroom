import { Search } from "lucide-react";
import { GmailMark } from "@/components/GmailMark";
import { Brand, type BrandId } from "./Brand";
import { Letter } from "./paper";

/*
 * One search, taken apart. The words someone typed split into the three parts Jev reads in them, each part becomes a
 * piece of the Gmail query, Gmail runs the query, and the letters it returns come back ranked by Jev. Each column of
 * the drawing is one part, so the words, the part and the piece of the query line up.
 */
const PARTS: { words: string; kind: string; query: string }[] = [
  { words: "Receipts", kind: "Category", query: 'label:"Receipts"' },
  { words: "from Uber", kind: "Sender", query: "from:uber.com" },
  { words: "last month", kind: "Window", query: "newer_than:30d" },
];
type Result = { mark: BrandId; from: string; subject: string; when: string; score: number; unread: boolean };
const RESULTS: Result[] = [
  { mark: "uber", from: "Uber Receipts", subject: "Your Tuesday morning trip with Uber", when: "Sep 3", score: 0.96, unread: true },
  { mark: "ubereats", from: "Uber Eats", subject: "Your order from Saigon Sandwich is complete", when: "Aug 28", score: 0.91, unread: true },
  { mark: "uber", from: "Uber Receipts", subject: "Your Friday evening trip with Uber", when: "Aug 14", score: 0.88, unread: false },
];
const unread = RESULTS.filter((r) => r.unread).length;
const words = PARTS.map((p) => p.words).join(" ");
const query = PARTS.map((p) => p.query).join(" ");

const cols = "grid grid-cols-3";

export function SearchDiagram() {
  const label = `The search "${words}" split into a category, Receipts, a sender, uber.com, and a window of 30 days, compiled into the Gmail query ${query}. Gmail returns ${RESULTS.length} letters, ${unread} unread, ranked by Jev at ${RESULTS.map((r) => r.score.toFixed(2)).join(", ")}.`;
  return (
    <figure className="m-0" aria-label={label}>
      <div className="relative rounded-[var(--r-control)] border border-ink bg-panel">
        <Search size={20} className="absolute left-4 top-1/2 hidden -translate-y-1/2 md:block" aria-hidden="true" />
        <div className={cols}>
          {PARTS.map((p) => <span key={p.kind} className="min-w-0 px-1 py-3.5 text-center text-[clamp(16px,2.2vw,28px)] font-semibold leading-tight sm:py-4">{p.words}</span>)}
        </div>
      </div>
      <div className={cols} aria-hidden="true">
        {PARTS.map((p) => (
          <div key={p.kind} className="flex flex-col items-center">
            <i className="leader h-5 sm:h-7" />
            <span className="plate plate--paper">{p.kind}</span>
            <i className="leader h-5 sm:h-7" />
          </div>
        ))}
      </div>
      <code className={`${cols} rounded-[var(--r-control)] bg-ink py-3 text-page sm:py-3.5`}>
        {PARTS.map((p) => <span key={p.kind} className="min-w-0 px-1 text-center font-mono text-[clamp(10.5px,1.25vw,15px)] leading-tight [overflow-wrap:anywhere]">{p.query}</span>)}
      </code>
      <div className="flex flex-col items-center" aria-hidden="true">
        <i className="leader h-6" />
        <span className="tile"><GmailMark size={20} /></span>
        <i className="leader h-6" />
      </div>
      <p className="display m-0 mb-4 text-center text-[clamp(22px,2.2vw,30px)] leading-none"><span className="num">{RESULTS.length}</span> results <span className="text-muted">· <span className="num">{unread}</span> unread</span></p>
      <ol className="m-0 grid list-none gap-4 p-0 md:grid-cols-3">
        {RESULTS.map((r) => (
          <li key={r.subject} className="min-w-0">
            <Letter
              className="h-full"
              stamp={<Brand id={r.mark} size={24} />}
              from={r.from}
              subject={r.subject}
              date={r.when}
              unread={r.unread}
              top={<span className="plate" title={`Jev rates it ${r.score.toFixed(2)} relevant`}>{r.score.toFixed(2).replace(/^0/, "")}</span>}
            />
          </li>
        ))}
      </ol>
    </figure>
  );
}
