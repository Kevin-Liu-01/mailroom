import { Landmark, Shield, Trash2, type LucideIcon } from "lucide-react";
import { Brand, BrandGlyph, Person, type BrandId } from "./Brand";
import { Envelope, IsoBox, Patterns, Plate, dataText, fit, ink, iso, path, poly, viewBox } from "./iso";

/*
 * Four senders as four stacks of their mail, each as tall as the mail they sent in 90 days. A stack stands on the
 * verdict you gave it: the two Jev rates disposable stand on hatched Trash pallets, the bank on a plain one, and the
 * person who writes to you on a protected one. The list beside the drawing gives each sender's numbers.
 */
type Verdict = "trash" | "keep" | "protect";
type Row = { mark: BrandId | { initials: string }; name: string; domain: string; messages: number; unread: number; disposable: number; verdict: Verdict };

const ROWS: Row[] = [
  { mark: "target", name: "Target", domain: "em.target.com", messages: 214, unread: 1, disposable: 0.96, verdict: "trash" },
  { mark: "linkedin", name: "LinkedIn", domain: "news.linkedin.com", messages: 168, unread: 0.97, disposable: 0.91, verdict: "trash" },
  { mark: "chase", name: "Chase", domain: "chase.com", messages: 42, unread: 0.12, disposable: 0.08, verdict: "keep" },
  { mark: { initials: "MK" }, name: "Maria K.", domain: "maria.k@gmail.com", messages: 19, unread: 0, disposable: 0.02, verdict: "protect" },
];

const VERDICTS: Record<Verdict, { label: string; plate: string; icon: LucideIcon }> = {
  trash: { label: "Trash after 30 days", plate: "Trash", icon: Trash2 },
  keep: { label: "Keep", plate: "Keep", icon: Landmark },
  protect: { label: "Protect", plate: "Protect", icon: Shield },
};

const total = ROWS.reduce((n, r) => n + r.messages, 0);
const reclaimable = ROWS.filter((r) => r.verdict === "trash").reduce((n, r) => n + r.messages, 0);
const pct = (n: number) => `${Math.round(n * 100)}%`;

const D = 50;            // stacks stand this far apart along u and -v, so they line up across the screen
const HU = 22, HV = 15;  // half an envelope, along u and v
const PAL = 7;           // how far a pallet runs past its stack
const PAL_H = 5;
const PER = 0.42;        // height per message

function Stack({ k, row, prefix }: { k: number; row: Row; prefix: string }) {
  const cu = k * D, cv = -k * D;
  const h = Math.max(4, row.messages * PER);
  const z0 = PAL_H;
  const u0 = cu - HU, u1 = cu + HU, v0 = cv - HV, v1 = cv + HV;
  const trash = row.verdict === "trash";
  const lines: string[] = [];
  for (let z = z0 + 4; z < z0 + h - 1; z += 4) {
    lines.push(path([iso(u0, v1, z), iso(u1, v1, z)]));
    lines.push(path([iso(u1, v1, z), iso(u1, v0, z)]));
  }
  const top = iso(u0, v0, z0 + h + 3);
  const [x] = iso(cu, cv);
  const plateY = iso(u1 + PAL, v1 + PAL, 0)[1] + 15;
  return (
    <g>
      <IsoBox u0={u0 - PAL} u1={u1 + PAL} v0={v0 - PAL} v1={v1 + PAL} h={PAL_H} shadow weight={1.25} fill={trash ? { left: `url(#${prefix}-hatch)`, right: `url(#${prefix}-hatch)` } : undefined}>
        {trash ? <polygon points={poly([iso(u0 - PAL, v0 - PAL, PAL_H), iso(u1 + PAL, v0 - PAL, PAL_H), iso(u1 + PAL, v1 + PAL, PAL_H), iso(u0 - PAL, v1 + PAL, PAL_H)])} fill={`url(#${prefix}-hatch)`} /> : null}
        {row.verdict === "protect" ? <polygon points={poly([iso(u0 - PAL + 3, v0 - PAL + 3, PAL_H), iso(u1 + PAL - 3, v0 - PAL + 3, PAL_H), iso(u1 + PAL - 3, v1 + PAL - 3, PAL_H), iso(u0 - PAL + 3, v1 + PAL - 3, PAL_H)])} style={{ fill: "none", stroke: "var(--ink)" }} strokeWidth={1.2} strokeDasharray="3 2.5" /> : null}
      </IsoBox>
      <IsoBox u0={u0} u1={u1} v0={v0} v1={v1} z={z0} h={h} tone="paper" weight={1.25}>
        {lines.map((d) => <path key={d} d={d} style={{ fill: "none", stroke: ink(22) }} strokeWidth={1} />)}
      </IsoBox>
      <Envelope u={u0 + 1} v={v0 + 1} z={z0 + h} w={2 * HU - 2} d={2 * HV - 2} weight={1.25}
        mark={typeof row.mark === "string" ? <BrandGlyph id={row.mark} x={HU - 7} y={HV - 1} size={12} /> : <text x={HU - 1} y={HV + 9} textAnchor="middle" style={{ ...dataText, fontSize: 9, fontWeight: 700 }}>{row.mark.initials}</text>} />
      <text x={x} y={top[1] - 12} textAnchor="middle" style={{ ...dataText, fontSize: 17, fontWeight: 700 }}>{row.messages}</text>
      <Plate x={x} y={plateY + 2} text={VERDICTS[row.verdict].plate} tone="paper" size={11} />
      {trash ? <Plate x={x} y={plateY + 23} text="30 days" tone="paper" size={9} /> : null}
    </g>
  );
}

function Stacks() {
  const prefix = "senders";
  const fitted = fit([
    iso(-HU - PAL, HV + PAL + 12), iso(-HU - PAL, -HV - PAL),
    iso((ROWS.length - 1) * D + HU + PAL, -(ROWS.length - 1) * D + HV + PAL),
    iso((ROWS.length - 1) * D + HU + PAL, -(ROWS.length - 1) * D - HV - PAL),
    [0, iso(HU + PAL, HV + PAL)[1] + 50],
    [0, iso(-HU, -HV, PAL_H + ROWS[0].messages * PER + 3)[1] - 34],
  ], 6);
  const label = `Four stacks of mail, one per sender, as tall as the mail each sent in 90 days: ${ROWS.map((r) => `${r.name} ${r.messages}, ${VERDICTS[r.verdict].label.toLowerCase()}`).join("; ")}.`;
  return (
    <svg viewBox={viewBox(fitted)} className="block h-auto w-full overflow-visible" role="img" aria-label={label}>
      <Patterns prefix={prefix} />
      {ROWS.map((row, k) => <Stack key={row.domain} k={k} row={row} prefix={prefix} />)}
    </svg>
  );
}

export function TrashDiagram() {
  return (
    <figure className="m-0 grid items-center gap-x-14 gap-y-10 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
      <div className="mx-auto w-full min-w-0 max-w-[620px] lg:order-2"><Stacks /></div>
      <div className="min-w-0">
        <div className="num text-[clamp(44px,5vw,72px)] leading-none">{reclaimable}</div>
        <p className="m-0 mt-2 text-[15px] text-muted">reclaimable of <b className="mono text-ink">{total}</b> messages in the last 90 days</p>
        <ul className="m-0 mt-7 list-none space-y-2.5 p-0">
          {ROWS.map((r) => {
            const v = VERDICTS[r.verdict];
            return (
              <li key={r.domain} className="paper grid grid-cols-[auto_minmax(0,1fr)] items-center gap-x-3.5 gap-y-2.5 px-3.5 py-3 sm:grid-cols-[auto_minmax(0,1fr)_auto]">
                <span className="tile tile--mark">{typeof r.mark === "string" ? <Brand id={r.mark} size={20} /> : <Person initials={r.mark.initials} size={26} />}</span>
                <span className="min-w-0">
                  <span className="flex items-baseline gap-2"><b className="truncate text-[14.5px] font-semibold leading-tight">{r.name}</b><span className="mono text-[12px] text-muted">{r.messages}</span></span>
                  <span className="mono block truncate text-[12px] leading-snug text-muted">{r.domain}</span>
                </span>
                <span className={`plate plate--paper col-start-2 justify-self-start sm:col-start-auto sm:justify-self-end ${r.verdict === "trash" ? "plate--trash" : ""}`}><v.icon size={12} aria-hidden="true" className="mr-1.5" />{v.label}</span>
                <span className="col-span-full grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3" title={`Jev rates it ${pct(r.disposable)} disposable, and ${pct(r.unread)} of it is unread`}>
                  <span className="meter"><i style={{ width: `${Math.max(r.disposable * 100, 2)}%` }} /></span>
                  <span className="mono text-[11.5px] text-muted"><b className="text-ink">{pct(r.disposable)}</b> disposable · {pct(r.unread)} unread</span>
                </span>
              </li>
            );
          })}
        </ul>
      </div>
    </figure>
  );
}
