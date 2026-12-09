import { FitLine } from "@/components/landing/Section";
import type { CSSProperties, ReactNode } from "react";
import type { LucideIcon } from "lucide-react";
import { Brand, BRANDS, Person, type BrandId } from "@/components/landing/Brand";

/**
 * An app page's opening: a plate with the page's icon (or a logo), a heading that always fits on one line, one line of
 * facts under it, and actions on the right. `heading` replaces the title outright, for a heading that renders itself
 * (the dashboard's account address). Each child of the facts line is one fact, usually a `Meta`.
 */
export function PageHead({ icon: Icon, logo, title, heading, mono = false, children, actions }: { icon?: LucideIcon; logo?: ReactNode; title?: string; heading?: ReactNode; mono?: boolean; children?: ReactNode; actions?: ReactNode }) {
  return (
    <header className="flex flex-wrap items-end justify-between gap-x-10 gap-y-5">
      <div className="flex min-w-0 flex-[1_1_420px] items-start gap-[clamp(14px,1.6vw,20px)]">
        {logo ? <span className="tile tile--lg tile--mark" aria-hidden="true">{logo}</span> : Icon ? <span className="tile tile--lg" aria-hidden="true"><Icon size={26} /></span> : null}
        <div className="min-w-0 flex-1">
          {heading ?? <FitLine as="h1" text={title ?? ""} voice={mono ? "mono" : "camber"} min={26} max={56} />}
          {children ? <p className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-1.5 text-[15px] text-muted">{children}</p> : null}
        </div>
      </div>
      {actions ? <div className="flex flex-wrap items-center gap-2">{actions}</div> : null}
    </header>
  );
}

/** One fact under a page title, with its icon. */
export function Meta({ icon: Icon, children }: { icon: LucideIcon; children: ReactNode }) {
  return <span className="inline-flex items-center gap-1.5"><Icon size={15} aria-hidden="true" />{children}</span>;
}

/** A part of an app page: an icon plate, a heading, an optional line under it, and an optional action on the right. */
export function SectionTitle({ icon: Icon, children, action, sub }: { icon?: LucideIcon; children: ReactNode; action?: ReactNode; sub?: ReactNode }) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-3">
      <div className="flex min-w-0 items-center gap-3.5">
        {Icon ? <span className="tile" aria-hidden="true"><Icon size={20} /></span> : null}
        <div className="min-w-0">
          <h2 className="text-[clamp(22px,2.2vw,30px)] leading-tight">{children}</h2>
          {sub ? <p className="mt-1 text-[14px] text-muted">{sub}</p> : null}
        </div>
      </div>
      {action}
    </div>
  );
}

/** A panel's title row: an icon plate, the name, and an optional action on the right. */
export function CardTitle({ icon: Icon, children, action }: { icon?: LucideIcon; children: ReactNode; action?: ReactNode }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3">
      <h2 className="flex items-center gap-3 text-[18px] leading-tight">
        {Icon ? <span className="tile tile--sm" aria-hidden="true"><Icon size={16} /></span> : null}
        {children}
      </h2>
      {action}
    </div>
  );
}

type Stat = { value: ReactNode; label: string; hint?: ReactNode; icon?: LucideIcon };

/**
 * A row of big figures, each named under it with its icon in the corner, in one panel with hairlines between. A figure
 * with no value takes no cell. On a phone the figures pair up, and an odd last one spans the row.
 */
export function StatStrip({ items }: { items: (Stat | null | false)[] }) {
  const shown = items.filter((s): s is Stat => Boolean(s) && (s as Stat).value != null);
  if (!shown.length) return null;
  return (
    <dl className="panel-flush grid grid-cols-2 gap-px bg-line lg:grid-cols-[repeat(var(--n),minmax(0,1fr))] [&>:last-child:nth-child(odd)]:col-span-2 lg:[&>:last-child:nth-child(odd)]:col-span-1" style={{ "--n": shown.length } as CSSProperties}>
      {shown.map((s) => (
        <div key={s.label} className="flex min-w-0 flex-col bg-surface px-[clamp(16px,2vw,28px)] py-[clamp(18px,2.2vw,30px)]">
          <dt className="order-2 mt-3 text-[14px] text-muted">{s.label}</dt>
          <dd className="order-1 flex min-w-0 items-center justify-between gap-3">
            <span className="num truncate text-[clamp(30px,3.2vw,48px)] leading-none">{s.value}</span>
            {s.icon ? <span className="tile tile--sm" aria-hidden="true"><s.icon size={16} /></span> : null}
          </dd>
          {s.hint ? <dd className="order-3 mt-0.5 text-[13px] text-muted">{s.hint}</dd> : null}
        </div>
      ))}
    </dl>
  );
}

/** An empty state: an icon plate, one line, and an optional action. */
export function Empty({ icon: Icon, children, action }: { icon?: LucideIcon; children: ReactNode; action?: ReactNode }) {
  return (
    <div className="panel flex flex-wrap items-center gap-4">
      {Icon ? <span className="tile tile--sm" aria-hidden="true"><Icon size={16} /></span> : null}
      <p className="min-w-0 flex-1 text-[15px] text-muted">{children}</p>
      {action}
    </div>
  );
}

/**
 * A probability as a labeled bar with its percentage. `strong` marks the signal the question was about: it takes the
 * ink and the weight, and the others stay quiet beside it.
 */
export function Meter({ value, label, strong = false, width = 44 }: { value: number; label: string; strong?: boolean; width?: number }) {
  const p = Math.round(Math.max(0, Math.min(1, value)) * 100);
  return (
    <span className={`inline-flex items-center gap-1.5 whitespace-nowrap text-[12.5px] ${strong ? "font-semibold text-ink" : "text-muted"}`} title={`${label}: ${p}%`}>
      <span>{label}</span>
      <span className={`meter ${strong ? "" : "meter--quiet"}`} style={{ width, height: strong ? 6 : 4 }}><i style={{ width: `${p}%` }} /></span>
      <span className="font-mono text-[12px] tabular-nums">{p}%</span>
    </span>
  );
}

type BarRow = { label: string; value: number; hint?: string; strong?: boolean };

/**
 * Labeled rows with bars on one scale. The rows share one grid, so the bars start at the same x whatever the labels'
 * lengths. `quiet` draws thin grey bars, for figures that sit beside a main one; a row marked `strong` keeps the ink.
 * `compact` sets the rows small enough for a table cell.
 */
export function Bars({ rows, max, quiet = false, compact = false }: { rows: BarRow[]; max?: number; quiet?: boolean; compact?: boolean }) {
  const top = max ?? Math.max(1, ...rows.map((r) => r.value));
  const size = compact ? "grid-cols-[max-content_56px_max-content] gap-x-2 gap-y-1.5 text-[12.5px]" : "grid-cols-[minmax(0,max-content)_minmax(48px,1fr)_auto] gap-x-3 gap-y-2 text-[13.5px]";
  return (
    <ul className={`grid list-none items-center p-0 ${size} ${quiet ? "text-muted" : ""}`}>
      {rows.map((r) => {
        const loud = !quiet || r.strong;
        return (
          <li key={r.label} className="contents" title={`${r.label}: ${r.hint ?? r.value}`}>
            <span className={`truncate ${quiet && r.strong ? "font-semibold text-ink" : ""}`}>{r.label}</span>
            <span className={loud ? "meter" : "meter meter--quiet h-1"}><i style={{ width: `${Math.max(2, (r.value / top) * 100)}%` }} /></span>
            <span className={`text-right font-mono tabular-nums ${compact ? "text-[12px]" : "text-[12.5px]"} ${quiet && r.strong ? "text-ink" : "text-muted"}`}>{r.hint ?? r.value}</span>
          </li>
        );
      })}
    </ul>
  );
}

/* ---- Senders --------------------------------------------------------------------------------- */
const DOMAIN_ALIASES: Record<string, BrandId> = {
  bankofamerica: "bofa", americanexpress: "amex", "1password": "onepassword", atlassian: "jira", instructure: "canvas", "lu": "luma", wellsfargo: "wellsfargo", nytimes: "nytimes", ubereats: "ubereats",
};
/** The brand mark for a sender domain when we have one. */
export function brandForDomain(domain: string): BrandId | null {
  const labels = domain.toLowerCase().split(".").filter((l) => l && !["com", "org", "net", "io", "co", "app", "ai", "dev", "so", "me", "us", "uk", "ca", "edu", "gov", "email", "mail", "news", "info", "em", "e", "notifications", "noreply", "no-reply", "hello", "support", "team", "reply"].includes(l));
  // own keys only: the domain is the sender's to write, and `in` also matches what every object inherits
  // (`constructor.example.com` picked Object as a brand and its render threw; security audit 2026-10)
  for (const l of labels) {
    if (Object.hasOwn(DOMAIN_ALIASES, l)) return DOMAIN_ALIASES[l];
    if (Object.hasOwn(BRANDS, l)) return l as BrandId;
  }
  return null;
}

/** A sender's mark on a paper plate: the brand in color when known, otherwise initials in a ring. */
export function SenderMark({ from, size = 18 }: { from: string; size?: number }) {
  const email = from.match(/<([^>]+)>/)?.[1] ?? from.trim();
  const domain = email.split("@")[1] ?? "";
  const name = from.replace(/<[^>]+>/, "").replace(/["']/g, "").trim() || email.split("@")[0];
  const brand = domain ? brandForDomain(domain) : null;
  const initials = name.split(/\s+/).slice(0, 2).map((w) => w[0]?.toUpperCase() ?? "").join("") || "?";
  return (
    <span className="tile tile--sm tile--mark" aria-hidden="true">
      {brand ? <Brand id={brand} size={size} /> : <Person initials={initials} size={size + 4} />}
    </span>
  );
}
