import type { CSSProperties, ReactNode } from "react";
import { Envelope, Floor, FlyingLetter, IsoBox, Patterns, Plate, Wire, dataText, fit, ink, iso, monoWidth, path, poly, svgText, viewBox, type Box, type Pt } from "./iso";
import { Belt, Bin, Card, Crate, Leader, Meter, Tower, Turntable } from "./parts";
import { BrandGlyph, type BrandId } from "./Brand";


/*
 * How a run works, as one line through the mailroom. A belt carries mail past four machines in the order a run uses
 * them: Gmail filters at the gate, the aging rules, the JEV sorter, and the printer that writes the receipt. The belt
 * zigzags, so every machine sits at the same height and the line reads left to right. Each machine holds up a card with
 * its real data. Wide screens see the whole line; narrower ones see each machine close up, in order.
 */

const L = 200;          // belt length between corners
const BW = 36;          // belt width
const BH = 8;           // belt height
const TOP = BH + 1;     // where mail rides

// The belt's corners, in (u, v): it runs +u, -v, +u, -v.
const P0: [number, number] = [-30, 0];
const T1: [number, number] = [L, 0];
const T2: [number, number] = [L, -L];
const T3: [number, number] = [2 * L, -L];
const END: [number, number] = [2 * L, -1.5 * L + 30];

// The machines, one per leg, at the middle of each leg.
const S1: [number, number] = [L / 2, 0];
const S2: [number, number] = [L, -L / 2];
const S3: [number, number] = [1.5 * L, -L];
const S4: [number, number] = [2 * L, -1.5 * L];

const at = (p: readonly [number, number], z = 0) => iso(p[0], p[1], z);

// Where each machine's goods land: the DEV bin past the gate, the archive crate and the Trash bin either side of the
// rules, and the sorter itself.
const DEV_BIN: [number, number] = [S1[0] + 30, S1[1] + 56];
const CRATE: [number, number] = [S2[0] - 60, S2[1] - 8];
const TRASH: [number, number] = [S2[0] + 70, S2[1] + 6];
const TOWER_HALF = 34;

/** The one slab the whole line stands on: a staircase that follows the belt, wide enough for every machine. */
const FLOOR: Pt[] = [
  [-70, 92], [T1[0] + 36, 92], [T1[0] + 36, -36], [T1[0] + 106, -36], [T1[0] + 106, T2[1] + 50],
  [T3[0] + 38, T2[1] + 50], [T3[0] + 38, S4[1] - 42], [T3[0] - 38, S4[1] - 42], [T3[0] - 38, T2[1] - 52],
  [T2[0] - 34, T2[1] - 52], [T2[0] - 34, T2[1] + 50], [T1[0] - 96, T2[1] + 50], [T1[0] - 96, -36], [-70, -36],
];

/* ---------------------------------------------------------------------------------------------------------------- */
/* Card contents: the real routes, rules, answers and receipt. */

const ROUTES: { query: string; label: string }[] = [
  { query: "from:github.com", label: "Dev Notifications" },
  { query: "from:noreply@uber.com", label: "Receipts" },
  { query: "from:linkedin.com", label: "Social Media" },
];
const AGING: { what: string; days: number; action: string; trash?: boolean }[] = [
  { what: "Receipts left in the inbox", days: 2, action: "Archive" },
  { what: "Unread promotions", days: 14, action: "Mark read" },
  { what: "Sign-in codes", days: 30, action: "Trash", trash: true },
];
const ANSWERS: { q: string; p: number; t?: number }[] = [
  { q: "Automated", p: 0.93, t: 0.85 },
  { q: "Needs action", p: 0.21, t: 0.7 },
  { q: "Time-sensitive", p: 0.34 },
  { q: "Disposable", p: 0.67, t: 0.8 },
];
const RECEIPT: [string, number][] = [["Labeled", 212], ["Archived", 96], ["Trashed", 14]];
const TOTAL = RECEIPT.reduce((n, [, v]) => n + v, 0);

const SIZE = { stencil: 7.5, data: 7.2, small: 6.2 };
const pad = 10;
const row = 17;

/** A Gmail label on a card: an ink plate, sized to its name. (x, y) is its left edge and middle. */
function LabelPlate({ x, y, text, size = 6 }: { x: number; y: number; text: string; size?: number }) {
  const track = size * 0.12;
  const w = monoWidth(text, size, track) + size * 1.6;
  const h = size * 1.75;
  return (
    <g>
      <rect x={x} y={y - h / 2} width={w} height={h} rx={2} style={{ fill: "var(--ink)" }} />
      <text x={x + w / 2} y={y + size * 0.36} textAnchor="middle" style={{ ...svgText, fill: "var(--page)", fontSize: size, letterSpacing: track }}>{text}</text>
    </g>
  );
}

/** An action on a card: a paper plate with an ink edge, hatched when it sends mail to Trash. */
function ActionPlate({ x, y, text, trash = false, size = 6, prefix }: { x: number; y: number; text: string; trash?: boolean; size?: number; prefix: string }) {
  const track = size * 0.12;
  const w = monoWidth(text, size, track) + size * 1.6;
  const h = size * 1.75;
  return (
    <g>
      <rect x={x} y={y - h / 2} width={w} height={h} rx={2} style={{ fill: "var(--panel)", stroke: "var(--ink)" }} strokeWidth={1} />
      {trash ? <rect x={x} y={y - h / 2} width={w} height={h} rx={2} fill={`url(#${prefix}-hatch)`} opacity={0.45} /> : null}
      <text x={x + w / 2} y={y + size * 0.36} textAnchor="middle" style={{ ...svgText, fontSize: size, letterSpacing: track, paintOrder: "stroke", stroke: "var(--panel)", strokeWidth: trash ? 2.5 : 0 }}>{text}</text>
    </g>
  );
}

const routesW = 2 * pad + Math.max(...ROUTES.map((r) => monoWidth(r.query, SIZE.data) + 8 + monoWidth(r.label.toUpperCase(), 6, 0.72) + 9.6));
const routesH = 2 * pad + ROUTES.length * row - 6;
function RoutesCard({ x, y }: { x: number; y: number }) {
  return (
    <Card x={x} y={y} w={routesW} h={routesH}>
      {ROUTES.map((r, i) => {
        const cy = y + pad + 5 + i * row;
        const lx = x + routesW - pad - (monoWidth(r.label.toUpperCase(), 6, 0.72) + 9.6);
        return (
          <g key={r.query}>
            <text x={x + pad} y={cy + 2.5} style={{ ...dataText, fontSize: SIZE.data }}>{r.query}</text>
            <LabelPlate x={lx} y={cy} text={r.label.toUpperCase()} />
          </g>
        );
      })}
    </Card>
  );
}

const agingW = 2 * pad + Math.max(...AGING.map((a) => monoWidth(`${a.days} days`, SIZE.data) + 10 + a.what.length * 3.3 + 8 + monoWidth(a.action.toUpperCase(), 6, 0.72) + 9.6));
const agingH = 2 * pad + AGING.length * row - 6;
function AgingCard({ x, y, prefix }: { x: number; y: number; prefix: string }) {
  const dayW = monoWidth("14 days", SIZE.data) + 10;
  return (
    <Card x={x} y={y} w={agingW} h={agingH}>
      {AGING.map((a, i) => {
        const cy = y + pad + 5 + i * row;
        const ax = x + agingW - pad - (monoWidth(a.action.toUpperCase(), 6, 0.72) + 9.6);
        return (
          <g key={a.what}>
            <text x={x + pad} y={cy + 2.5} style={{ ...dataText, fontSize: SIZE.data, fontWeight: 700 }}>{`${a.days} days`}</text>
            <text x={x + pad + dayW} y={cy + 2.5} style={{ fill: "var(--muted)", fontFamily: "var(--font-sans)", fontSize: 7, fontWeight: 500 }}>{a.what}</text>
            <ActionPlate x={ax} y={cy} text={a.action.toUpperCase()} trash={a.trash} prefix={prefix} />
          </g>
        );
      })}
    </Card>
  );
}

const ticketW = 184;
const ticketH = 2 * pad + 18 + ANSWERS.length * 16 + 4;
function TicketCard({ x, y }: { x: number; y: number }) {
  const w = ticketW - 2 * pad;
  const mx = x + pad + 70;
  const mw = w - 70 - 24;
  return (
    <Card x={x} y={y} w={ticketW} h={ticketH} tear>
      <text x={x + pad} y={y + pad + 6} style={{ ...dataText, fontSize: SIZE.data }}>Category</text>
      <LabelPlate x={mx} y={y + pad + 3.5} text="RECRUITING" />
      <text x={x + ticketW - pad} y={y + pad + 6} textAnchor="end" style={{ ...dataText, fontSize: SIZE.data, fontWeight: 700 }}>.88</text>
      {ANSWERS.map((a, i) => {
        const cy = y + pad + 22 + i * 16;
        return (
          <g key={a.q}>
            <text x={x + pad} y={cy + 2.5} style={{ ...dataText, fontSize: SIZE.data }}>{a.q}</text>
            <Meter x={mx} y={cy - 1.5} w={mw} p={a.p} t={a.t} />
            <text x={x + ticketW - pad} y={cy + 2.5} textAnchor="end" style={{ ...dataText, fontSize: SIZE.data, fontWeight: 700 }}>{a.p.toFixed(2).replace(/^0/, "")}</text>
          </g>
        );
      })}
    </Card>
  );
}

const receiptW = 120;
const receiptH = 2 * pad + 14 + RECEIPT.length * 13 + 20;
function ReceiptCard({ x, y }: { x: number; y: number }) {
  const right = x + receiptW - pad;
  return (
    <Card x={x} y={y} w={receiptW} h={receiptH} tear>
      <text x={x + pad} y={y + pad + 6} style={{ ...svgText, fontSize: SIZE.stencil, letterSpacing: 1.1 }}>Run 0142</text>
      <path d={`M${x + pad} ${y + pad + 12} H${right}`} style={{ fill: "none", stroke: ink(45) }} strokeWidth={1} strokeDasharray="1 2" />
      {RECEIPT.map(([name, n], i) => {
        const cy = y + pad + 26 + i * 13;
        return (
          <g key={name}>
            <text x={x + pad} y={cy} style={{ ...dataText, fontSize: SIZE.data }}>{name}</text>
            <text x={right} y={cy} textAnchor="end" style={{ ...dataText, fontSize: SIZE.data, fontWeight: 700 }}>{n}</text>
          </g>
        );
      })}
      <path d={`M${x + pad} ${y + receiptH - 21} H${right} M${x + pad} ${y + receiptH - 19} H${right}`} style={{ stroke: ink(60) }} strokeWidth={0.8} />
      <text x={x + pad} y={y + receiptH - 8} style={{ ...svgText, fontSize: SIZE.stencil, letterSpacing: 1.1 }}>Changed</text>
      <text x={right} y={y + receiptH - 8} textAnchor="end" style={{ ...dataText, fontSize: 8, fontWeight: 700 }}>{TOTAL}</text>
    </Card>
  );
}

/** The Undo key: a ring with the undo arrow, the one control on the receipt. */
function UndoKey({ cx, cy }: { cx: number; cy: number }) {
  return (
    <g>
      <circle cx={cx} cy={cy} r={15} style={{ fill: "var(--panel)" }} />
      <circle className="wire" cx={cx} cy={cy} r={15} />
      <circle className="signal" cx={cx} cy={cy} r={15} />
      <g transform={`translate(${cx - 8} ${cy - 8}) scale(0.6667)`} style={{ fill: "none", stroke: "var(--ink)", strokeWidth: 3, strokeLinecap: "round", strokeLinejoin: "round" }}>
        <path d="M9 14 4 9l5-5" />
        <path d="M4 9h10.5a5.5 5.5 0 0 1 5.5 5.5a5.5 5.5 0 0 1-5.5 5.5H11" />
      </g>
      <text x={cx} y={cy + 27} textAnchor="middle" style={{ ...svgText, fontSize: 6.5, letterSpacing: 1.4 }}>Undo</text>
    </g>
  );
}

/* ---------------------------------------------------------------------------------------------------------------- */
/* The machines. */

/** The filter gate: two posts and a crossbar over the belt, with the route plates along the bar's near face. */
function Gate({ c }: { c: readonly [number, number] }) {
  const [cu, cv] = c;
  const H = 62;
  const post = (v: number) => <IsoBox u0={cu - 4} u1={cu + 4} v0={v - 4} v1={v + 4} h={H} tone="dark" weight={1.25} />;
  return { far: post(cv - BW / 2 - 8), near: post(cv + BW / 2 + 8), bar: <IsoBox u0={cu - 5} u1={cu + 5} v0={cv - BW / 2 - 12} v1={cv + BW / 2 + 12} z={H} h={9} tone="dark" weight={1.25} /> };
}

/** The receipt printer: a squat box with a paper slot on top. */
function Printer({ c }: { c: readonly [number, number] }) {
  const [cu, cv] = c;
  const half = 26;
  const h = 30;
  return (
    <IsoBox u0={cu - half} u1={cu + half} v0={cv - half} v1={cv + half} h={h} shadow weight={1.5}>
      <polygon points={[iso(cu - 14, cv - 3, h), iso(cu + 14, cv - 3, h), iso(cu + 14, cv + 3, h), iso(cu - 14, cv + 3, h)].map(([x, y]) => `${x},${y}`).join(" ")} style={{ fill: "var(--ink)" }} />
      {[10, 16].map((z) => <path key={z} d={path([iso(cu + half, cv + 6, z), iso(cu + half, cv + 18, z)])} style={{ fill: "none", stroke: ink(45) }} strokeWidth={1.2} />)}
    </IsoBox>
  );
}

/* ---------------------------------------------------------------------------------------------------------------- */

type Stage = { id: string; title: string; caption: string };
const STAGES: Stage[] = [
  { id: "filters", title: "Filters", caption: "Gmail filters file new mail the moment it lands." },
  { id: "rules", title: "Rules", caption: "Free searches archive, read or trash mail as it ages." },
  { id: "jev", title: "Jev", caption: "Jev answers five questions about mail no rule placed." },
  { id: "receipt", title: "Receipt", caption: "Mailroom records every change, and one click undoes it." },
];

// Cards: below the line for the first and third machines, above it for the second and fourth. Offsets are screen
// units from each machine's foot.
const CARD = { routes: 92, aging: 92, ticket: 74, receipt: 64 };

function cards() {
  const s1 = at(S1), s2 = at(S2), s3 = at(S3), s4 = at(S4);
  return {
    routes: { x: s1[0] - routesW / 2, y: s1[1] + CARD.routes },
    aging: { x: s2[0] - agingW / 2, y: s2[1] - CARD.aging - agingH },
    ticket: { x: s3[0] - ticketW / 2, y: s3[1] + CARD.ticket },
    receipt: { x: s4[0] - receiptW / 2 - 14, y: s4[1] - CARD.receipt - receiptH },
  };
}

function Scene({ prefix }: { prefix: string }) {
  const beltTop = (p: readonly [number, number]) => at(p, TOP);
  const line = path([beltTop(P0), beltTop(T1), beltTop(T2), beltTop(T3), beltTop(END)]);
  const gate = Gate({ c: S1 });
  const intoTower: [number, number] = [S3[0] - TOWER_HALF, S3[1]];
  const outOfTower: [number, number] = [S3[0] + TOWER_HALF, S3[1]];

  // The run's story, one letter per machine: GitHub matches a filter, an Uber receipt ages into the archive, a sign-in
  // code ages into Trash, and a recruiter no rule knows goes through the sorter and on to the end of the line.
  const mail: { key: string; brand?: BrandId; d: string; dur: string; begin: string }[] = [
    { key: "github", brand: "github", d: path([beltTop(P0), beltTop(S1), at(DEV_BIN, 44)]), dur: "3.4s", begin: "0s" },
    { key: "uber", brand: "uber", d: path([beltTop(P0), beltTop(T1), beltTop(S2), at(CRATE, 40)]), dur: "5.2s", begin: "1.2s" },
    { key: "google", brand: "google", d: path([beltTop(P0), beltTop(T1), beltTop([S2[0], S2[1] + 6]), at(TRASH, 42)]), dur: "5.2s", begin: "2.9s" },
    { key: "recruiter-in", d: path([beltTop(P0), beltTop(T1), beltTop(T2), beltTop(intoTower)]), dur: "6.6s", begin: "0.5s" },
    { key: "recruiter-out", d: path([beltTop(outOfTower), beltTop(T3), beltTop([END[0], END[1] + 8])]), dur: "3.2s", begin: "2.2s" },
  ];

  return (
    <g>
      <Patterns prefix={prefix} />
      <Floor prefix={prefix} points={FLOOR} radius={16} />

      {/* Rules: the archive crate on the far side of the belt */}
      <Crate cu={CRATE[0]} cv={CRATE[1]} half={26} h={30} />

      {/* the belt, its corners, and the far post of the gate */}
      {gate.far}
      <Belt from={P0} to={T1} w={BW} h={BH} />
      <Belt from={T1} to={T2} w={BW} h={BH} />
      <Belt from={T2} to={T3} w={BW} h={BH} />
      <Belt from={T3} to={END} w={BW} h={BH} />
      <Turntable cu={T1[0]} cv={T1[1]} half={BW / 2 + 4} h={BH + 1} />
      <Turntable cu={T2[0]} cv={T2[1]} half={BW / 2 + 4} h={BH + 1} />
      <Turntable cu={T3[0]} cv={T3[1]} half={BW / 2 + 4} h={BH + 1} />
      <Wire d={line} />

      {/* mail waiting at the start of the line */}
      {(["chase", "uber", "spotify", "linkedin"] as BrandId[]).map((b, i) => (
        <Envelope key={b} u={P0[0] - 22 + (i % 2)} v={-11 + (i === 2 ? 1 : 0)} z={TOP + i * 3.5} weight={1.25} mark={i === 3 ? <BrandGlyph id={b} x={11.5} y={7} size={7} /> : undefined} />
      ))}

      {/* Filters: the gate, and the bin filtered mail drops into */}
      {gate.near}
      {gate.bar}
      <Bin cu={DEV_BIN[0]} cv={DEV_BIN[1]} half={24} h={34} brands={["github", "vercel"]} prefix={prefix} plateAt="none" />

      {/* Rules: Trash on the near side of the belt */}
      <Bin cu={TRASH[0]} cv={TRASH[1]} half={24} h={34} brands={["google"]} trash prefix={prefix} plateAt="none" />

      {/* Jev */}
      <Tower cu={S3[0]} cv={S3[1]} half={TOWER_HALF} h={92}>
        <polygon points={poly([iso(S3[0] + TOWER_HALF, S3[1] - BW / 2 - 1, 15), iso(S3[0] + TOWER_HALF, S3[1] + BW / 2 + 1, 15), iso(S3[0] + TOWER_HALF, S3[1] + BW / 2 + 1, 0), iso(S3[0] + TOWER_HALF, S3[1] - BW / 2 - 1, 0)])} style={{ fill: "var(--page)", stroke: ink(70) }} strokeWidth={1} />
      </Tower>

      {/* Receipt */}
      <Printer c={S4} />

      {/* letters in flight */}
      {mail.map((m) => <FlyingLetter key={m.key} d={m.d} brand={m.brand} dur={m.dur} begin={m.begin} size={0.8} />)}

      {/* what the crate and the Trash bin are */}
      <Plate x={iso(CRATE[0], CRATE[1] + 26, 15)[0]} y={iso(CRATE[0], CRATE[1] + 26, 15)[1]} text="Archive" size={8} />
      <Plate x={iso(TRASH[0] + 24, TRASH[1], 17)[0]} y={iso(TRASH[0] + 24, TRASH[1], 17)[1]} text="Trash" size={8} />

    </g>
  );
}

/** Each machine's card and the leader that ties it on, kept out of the scene so a close-up shows only its own card. */
function stageCards(prefix: string): ReactNode[] {
  const c = cards();
  const s1 = at(S1), s2 = at(S2), s3 = at(S3), s4 = at(S4);
  return [
    <g key="routes"><Leader from={[s1[0], c.routes.y]} to={at(DEV_BIN, 34)} /><RoutesCard {...c.routes} /></g>,
    <g key="aging"><Leader from={[s2[0], c.aging.y + agingH]} to={at(S2, TOP + 2)} /><AgingCard {...c.aging} prefix={prefix} /></g>,
    <g key="ticket"><Leader from={[s3[0], c.ticket.y]} to={at([S3[0] + TOWER_HALF, S3[1] + 10], 40)} /><TicketCard {...c.ticket} /></g>,
    <g key="receipt">
      <Leader from={[s4[0] - 14, c.receipt.y + receiptH + 4]} to={at(S4, 30)} />
      <ReceiptCard {...c.receipt} />
      <UndoKey cx={c.receipt.x + receiptW + 30} cy={c.receipt.y + receiptH / 2} />
    </g>,
  ];
}

/** The whole line's box, the share of it each machine's caption spans, and one box per machine for the close-ups. */
function boxes(): { full: Box; crops: Box[]; captions: CSSProperties } {
  const c = cards();
  const s = [at(S1), at(S2), at(S3), at(S4)];
  const full = fit([
    ...FLOOR.map(([u, v]) => iso(u, v)),
    [c.routes.x, c.routes.y + routesH + 6], [c.aging.x, c.aging.y - 6], [c.ticket.x, c.ticket.y + ticketH + 10],
    [c.receipt.x, c.receipt.y - 6], [c.receipt.x + receiptW + 48, c.receipt.y],
    at([S3[0] - TOWER_HALF, S3[1] - TOWER_HALF], 92),
  ], 8);
  const step = s[1][0] - s[0][0];
  const captions: CSSProperties = { marginLeft: `${(((s[0][0] - step / 2 - full.x) / full.w) * 100).toFixed(2)}%`, width: `${(((4 * step) / full.w) * 100).toFixed(2)}%` };
  const crop = (cx: number, y0: number, y1: number): Box => {
    const w = 240;
    return { x: Math.round(cx - w / 2), y: Math.round(y0), w, h: Math.round(y1 - y0) };
  };
  return {
    full,
    captions,
    crops: [
      crop(s[0][0] + 4, s[0][1] - 96, c.routes.y + routesH + 10),
      crop(s[1][0] + 8, c.aging.y - 10, s[1][1] + 76),
      crop(s[2][0], s[2][1] - 140, c.ticket.y + ticketH + 12),
      crop(s[3][0] + 12, c.receipt.y - 10, s[3][1] + 56),
    ],
  };
}

export function RunFlow() {
  const { full, crops, captions } = boxes();
  const label = "A run as one line through the mailroom. Gmail filters at the gate file mail from github.com into Dev Notifications, noreply@uber.com into Receipts and linkedin.com into Social Media. The aging rules archive receipts left in the inbox after 2 days, mark unread promotions read after 14 days and send sign-in codes to Trash after 30 days. The JEV sorter answers five questions for a recruiting email no rule placed: Recruiting at 0.88, automated 0.93, needs action 0.21, time-sensitive 0.34 and disposable 0.67. The printer writes the run's receipt: 212 labeled, 96 archived, 14 trashed, 322 changed in all, with an Undo key.";
  return (
    <figure className="m-0">
      <svg width="0" height="0" className="absolute" aria-hidden="true" focusable="false">
        <defs>
          <g id="flow-scene"><Scene prefix="flow" /></g>
          {stageCards("flow").map((card, i) => <g key={STAGES[i].id} id={`flow-card-${i}`}>{card}</g>)}
        </defs>
      </svg>
      <div className="hidden xl:block">
        <svg viewBox={viewBox(full)} className="block h-auto w-full overflow-visible" role="img" aria-label={label}>
          <use href="#flow-scene" />
          {STAGES.map((s, i) => <use key={s.id} href={`#flow-card-${i}`} />)}
        </svg>
        <ol className="m-0 mt-2 grid list-none grid-cols-4 p-0" style={captions}>
          {STAGES.map((s) => <StageText key={s.id} s={s} />)}
        </ol>
      </div>
      <ol className="m-0 grid list-none gap-x-8 gap-y-12 p-0 sm:grid-cols-2 xl:hidden">
        {STAGES.map((s, i) => (
          <li key={s.id} className="min-w-0">
            <svg viewBox={viewBox(crops[i])} className="crop block h-auto w-full" aria-hidden="true">
              <use href="#flow-scene" />
              <use href={`#flow-card-${i}`} />
            </svg>
            <StageText s={s} as="div" />
          </li>
        ))}
      </ol>
    </figure>
  );
}

function StageText({ s, as = "li" }: { s: Stage; as?: "li" | "div" }): ReactNode {
  const Tag = as;
  return (
    <Tag className="mt-4 min-w-0 px-3 text-center">
      <h3 className="m-0 text-[20px] font-semibold leading-tight">{s.title}</h3>
      <p className="mx-auto m-0 mt-1.5 max-w-[34ch] text-[15px] leading-snug text-muted">{s.caption}</p>
    </Tag>
  );
}
