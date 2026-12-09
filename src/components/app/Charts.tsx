import type { CSSProperties } from "react";
import type { MailboxStats } from "@/db/schema";
import { num } from "@/lib/format";

/** Diagonal ink hatching inside an ink edge: the shading the landing's drawings use. */
const HATCH: CSSProperties = { backgroundImage: "repeating-linear-gradient(-45deg, var(--ink) 0 1.6px, transparent 1.6px 4px)", boxShadow: "inset 0 0 0 1px var(--ink)" };

/**
 * Received per day over the last 14 days. Each day is a full-height column, so the pointer finds its tooltip
 * anywhere above the bar. The bar inside is at most 20 pixels wide, rounded at the top and square on the baseline,
 * hatched for past days and solid ink for today.
 */
export function VolumeBars({ daily }: { daily: MailboxStats["daily"] }) {
  const max = Math.max(1, ...daily.map((d) => d.received));
  const total = daily.reduce((n, d) => n + d.received, 0);
  return (
    <figure>
      <div className="flex h-24 items-stretch justify-between gap-[3px] border-b border-line" role="img" aria-label={`Messages received per day for the last ${daily.length} days, ${num(total)} in all`}>
        {daily.map((d, i) => {
          const today = i === daily.length - 1;
          return (
            <span key={d.date} className="flex max-w-5 flex-1 items-end" title={`${d.date}: ${num(d.received)} received`}>
              <span className={`w-full rounded-t-[4px]${today ? " bg-ink" : ""}`} style={{ height: `${Math.max(2, (d.received / max) * 100)}%`, ...(today ? {} : HATCH) }} />
            </span>
          );
        })}
      </div>
      <figcaption className="mt-2 flex justify-between font-mono text-[12px] text-muted">
        <span>{daily[0]?.date.slice(5)}</span>
        <span>Today</span>
      </figcaption>
    </figure>
  );
}

const READ = "color-mix(in srgb, var(--ink) 30%, transparent)";

/** The largest labels as thin bars on one scale: the unread part in ink from the left, the read part quiet after it. */
export function LabelBars({ labels }: { labels: MailboxStats["labels"] }) {
  const rows = Object.entries(labels).filter(([, v]) => v.threads > 0).sort((a, b) => b[1].threads - a[1].threads).slice(0, 10);
  const max = Math.max(1, ...rows.map(([, v]) => v.threads));
  if (!rows.length) return <p className="text-[14px] text-muted">No labeled mail yet. Run the policy once.</p>;
  return (
    <div className="space-y-3">
      <ul className="list-none space-y-2.5 p-0">
        {rows.map(([name, v]) => (
          <li key={name} className="grid grid-cols-[minmax(0,9rem)_minmax(0,1fr)_3.5rem] items-center gap-3 text-[13.5px]" title={`${name}: ${num(v.threads)} conversations, ${num(v.unread)} unread`}>
            <span className="truncate">{name}</span>
            <span className="flex h-2 gap-[2px] overflow-hidden rounded-full" style={{ width: `${Math.max(2, (v.threads / max) * 100)}%` }}>
              {v.unread ? <i className="block h-full bg-ink" style={{ flexGrow: v.unread }} /> : null}
              {v.threads > v.unread ? <i className="block h-full" style={{ flexGrow: v.threads - v.unread, background: READ }} /> : null}
            </span>
            <span className="text-right font-mono text-[12.5px] tabular-nums text-muted">{num(v.threads)}</span>
          </li>
        ))}
      </ul>
      <Legend items={[["Unread", "var(--ink)"], ["Read", READ]]} />
    </div>
  );
}

// Five steps of ink, evenly spaced in lightness, so neighbors stay apart on white and on black.
const TAB_SHADES = [100, 80, 60, 42, 26].map((p) => (p === 100 ? "var(--ink)" : `color-mix(in srgb, var(--ink) ${p}%, var(--page))`));
const TAB_ORDER = ["Primary", "Promotions", "Updates", "Social", "Forums"];

/** Inbox tabs as one thin segmented bar, with the legend in the bar's order. */
export function TabStack({ tabs }: { tabs: MailboxStats["tabs"] }) {
  const total = TAB_ORDER.reduce((n, k) => n + (tabs[k] ?? 0), 0);
  return (
    <div className="space-y-3">
      <div className={`flex h-2 gap-[2px] overflow-hidden rounded-full ${total ? "" : "bg-soft"}`} role="img" aria-label={TAB_ORDER.map((k) => `${k} ${num(tabs[k] ?? 0)}`).join(", ")}>
        {total ? TAB_ORDER.map((k, i) => (tabs[k] ? <i key={k} className="block h-full" style={{ flexGrow: tabs[k], background: TAB_SHADES[i] }} title={`${k}: ${num(tabs[k])}`} /> : null)) : null}
      </div>
      <Legend items={TAB_ORDER.map((k, i) => [k, TAB_SHADES[i], num(tabs[k] ?? 0)])} />
    </div>
  );
}

function Legend({ items }: { items: [string, string, string?][] }) {
  return (
    <ul className="flex list-none flex-wrap gap-x-4 gap-y-1 p-0 text-[13px] text-muted">
      {items.map(([name, color, value]) => (
        <li key={name} className="inline-flex items-center gap-1.5">
          <i className="inline-block size-2.5 rounded-[3px]" style={{ background: color } as CSSProperties} />
          {name}
          {value ? <span className="font-mono text-[12.5px] tabular-nums text-ink">{value}</span> : null}
        </li>
      ))}
    </ul>
  );
}
