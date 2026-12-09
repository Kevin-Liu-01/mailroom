import type { ReactNode } from "react";
import { IsoBox, Plate, Stamp, StandingLetter, ink, iso, path, plane, poly, type Pt } from "./iso";
import type { BrandId } from "./Brand";

/*
 * The furniture of the mailroom, shared by every drawing on the landing: open bins of standing letters, closed crates,
 * the JEV sorter, conveyor belts and the paper cards that machines print. All sizes are in the drawing's own units.
 */

const edge = (w = 1.5) => ({ strokeWidth: w, vectorEffect: "non-scaling-stroke" as const, strokeLinejoin: "round" as const });

export type BinProps = {
  cu: number; cv: number;
  /** half the footprint */
  half?: number;
  /** wall height */
  h?: number;
  brands?: BrandId[];
  /** Trash: the walls take the hatch */
  trash?: boolean;
  prefix: string;
  label?: string;
  tag?: string;
  /** where the name plate stands: on the near right face (default) or above the bin */
  plateAt?: "face" | "above" | "none";
};

/** An open bin with letters standing in it, stamped with their senders' marks, and its name on an ink plate. */
export function Bin({ cu, cv, half = 38, h = 52, brands = [], trash = false, prefix, label, tag, plateAt = "face" }: BinProps) {
  const RIM = 4;
  const u0 = cu - half, u1 = cu + half, v0 = cv - half, v1 = cv + half;
  const wallFill = trash ? `url(#${prefix}-hatch)` : ink(12, "var(--panel)");
  const wallFillR = trash ? `url(#${prefix}-hatch)` : ink(24, "var(--panel)");
  const span = 2 * half - 2 * RIM;
  const letters = brands.map((brand, k) => ({ brand, u: u0 + RIM + 5 + k * 10, v: v0 + RIM + 12 + k * 8, w: span - 14 - k * 10, h: h + 5 + (k % 2) * 4 - k }));
  const plate = label && plateAt !== "none" ? (plateAt === "face" ? iso(u1, cv, h / 2 + 2) : iso(cu, cv, h + 34)) : null;
  return (
    <g>
      <polygon points={poly([iso(u0 + 6, v0 + 6), iso(u1 + 13, v0 + 6), iso(u1 + 13, v1 + 13), iso(u0 + 6, v1 + 13)])} style={{ fill: ink(12) }} />
      <polygon points={poly([iso(u0 + RIM, v0 + RIM, 4), iso(u1 - RIM, v0 + RIM, 4), iso(u1 - RIM, v1 - RIM, 4), iso(u0 + RIM, v1 - RIM, 4)])} style={{ fill: ink(82, "var(--panel)") }} />
      <polygon points={poly([iso(u0 + RIM, v0 + RIM, h), iso(u1 - RIM, v0 + RIM, h), iso(u1 - RIM, v0 + RIM, 4), iso(u0 + RIM, v0 + RIM, 4)])} style={{ fill: ink(66, "var(--panel)") }} />
      <polygon points={poly([iso(u0 + RIM, v0 + RIM, h), iso(u0 + RIM, v1 - RIM, h), iso(u0 + RIM, v1 - RIM, 4), iso(u0 + RIM, v0 + RIM, 4)])} style={{ fill: ink(52, "var(--panel)") }} />
      {letters.map((l) => <StandingLetter key={l.brand} u={l.u} v={l.v} z0={6} w={l.w} h={l.h} brand={l.brand} />)}
      <polygon points={poly([iso(u0, v1, h), iso(u1, v1, h), iso(u1, v1, 0), iso(u0, v1, 0)])} style={{ fill: wallFill, stroke: ink(85) }} {...edge()} />
      <polygon points={poly([iso(u1, v0, h), iso(u1, v1, h), iso(u1, v1, 0), iso(u1, v0, 0)])} style={{ fill: wallFillR, stroke: ink(85) }} {...edge()} />
      <path
        d={`${path([iso(u0, v0, h), iso(u1, v0, h), iso(u1, v1, h), iso(u0, v1, h)])} Z ${path([iso(u0 + RIM, v0 + RIM, h), iso(u1 - RIM, v0 + RIM, h), iso(u1 - RIM, v1 - RIM, h), iso(u0 + RIM, v1 - RIM, h)])} Z`}
        fillRule="evenodd" style={{ fill: "var(--panel)", stroke: ink(85) }} {...edge()}
      />
      {plate ? (
        <g>
          <Plate x={plate[0]} y={plate[1] - (tag ? 11 : 0)} text={label!} />
          {tag ? <Plate x={plate[0]} y={plate[1] + 10} text={tag} tone="paper" size={10} /> : null}
        </g>
      ) : null}
    </g>
  );
}

/** A closed crate: a lid panel, and a strip of tape over the top and down the near face. A stencil may name it. */
export function Crate({ cu, cv, half = 34, h = 40, stencil }: { cu: number; cv: number; half?: number; h?: number; stencil?: string }) {
  const u0 = cu - half, u1 = cu + half, v0 = cv - half, v1 = cv + half;
  const lid = 7;
  return (
    <IsoBox u0={u0} v0={v0} u1={u1} v1={v1} h={h} shadow weight={1.25}>
      <polygon points={poly([iso(u0 + lid, v0 + lid, h), iso(u1 - lid, v0 + lid, h), iso(u1 - lid, v1 - lid, h), iso(u0 + lid, v1 - lid, h)])} style={{ fill: "none", stroke: ink(26) }} strokeWidth={1} vectorEffect="non-scaling-stroke" strokeLinejoin="round" />
      <path d={path([iso(cu, v0, h), iso(cu, v1, h), iso(cu, v1, 0)])} style={{ fill: "none", stroke: ink(20) }} strokeWidth={3} vectorEffect="non-scaling-stroke" strokeLinejoin="round" />
      {stencil ? (
        <g transform={plane(cu + half * 0.5, cv, h)}>
          <text x={0} y={0} textAnchor="middle" dominantBaseline="middle" transform="rotate(90)" style={{ fill: ink(45), fontFamily: "var(--font-mono)", fontWeight: 700, fontSize: 7, letterSpacing: 1.2, textTransform: "uppercase" }}>{stencil}</text>
        </g>
      ) : null}
    </IsoBox>
  );
}

/** The JEV sorter: a dark tower with its stamp on top, seams round its body and a vent on the near right face. */
export function Tower({ cu, cv, half = 42, h = 116, children }: { cu: number; cv: number; half?: number; h?: number; children?: ReactNode }) {
  const u0 = cu - half, u1 = cu + half, v0 = cv - half, v1 = cv + half;
  const seam = "color-mix(in srgb, var(--page) 24%, transparent)";
  const band = h * 0.57;
  return (
    <IsoBox u0={u0} v0={v0} u1={u1} v1={v1} h={h} tone="dark" shadow weight={1.5}>
      <path d={path([iso(u0, v1, band), iso(u1, v1, band), iso(u1, v0, band)])} style={{ fill: "none", stroke: seam }} strokeWidth={1} />
      {[0.12, 0.19, 0.26].map((t) => <path key={t} d={path([iso(u1, cv + half * 0.14, h * t), iso(u1, cv + half * 0.86, h * t)])} style={{ fill: "none", stroke: seam }} strokeWidth={1.2} />)}
      <Stamp u={cu} v={cv} z={h} size={half / 42} />
      {children}
    </IsoBox>
  );
}

/** A conveyor belt along one axis: a low box with slats across it. `from` and `to` share u or v. */
export function Belt({ from, to, w = 36, h = 8, slat = 10 }: { from: readonly [number, number]; to: readonly [number, number]; w?: number; h?: number; slat?: number }) {
  const alongU = from[1] === to[1];
  const [a, b] = alongU ? [Math.min(from[0], to[0]), Math.max(from[0], to[0])] : [Math.min(from[1], to[1]), Math.max(from[1], to[1])];
  const c = alongU ? from[1] : from[0];
  const box = alongU ? { u0: a, u1: b, v0: c - w / 2, v1: c + w / 2 } : { u0: c - w / 2, u1: c + w / 2, v0: a, v1: b };
  const slats: string[] = [];
  for (let t = a + slat; t < b - 2; t += slat) slats.push(alongU ? path([iso(t, c - w / 2, h), iso(t, c + w / 2, h)]) : path([iso(c - w / 2, t, h), iso(c + w / 2, t, h)]));
  return (
    <IsoBox {...box} h={h} shadow weight={1.25}>
      {slats.map((d) => <path key={d} d={d} style={{ fill: "none", stroke: ink(22) }} strokeWidth={1} />)}
    </IsoBox>
  );
}

/** A square turntable where a belt turns a corner, with its disc drawn in the top plane. */
export function Turntable({ cu, cv, half = 22, h = 8 }: { cu: number; cv: number; half?: number; h?: number }) {
  return (
    <IsoBox u0={cu - half} v0={cv - half} u1={cu + half} v1={cv + half} h={h} shadow weight={1.25}>
      <g transform={plane(cu, cv, h)}>
        <circle r={half - 5} style={{ fill: "none", stroke: ink(40) }} strokeWidth={1} />
        <circle r={2} style={{ fill: ink(55) }} />
      </g>
    </IsoBox>
  );
}

/**
 * Upright paper, square to the viewer: what a machine prints, or a sign it holds up. (x, y) is the top left corner.
 * A `tear` edge cuts teeth along the bottom, like a receipt torn off its roll.
 */
export function Card({ x, y, w, h, tear = false, children }: { x: number; y: number; w: number; h: number; tear?: boolean; children?: ReactNode }) {
  const teeth = Math.max(2, Math.round(w / 9));
  const tw = w / teeth;
  const bottom = tear
    ? Array.from({ length: teeth }, (_, i) => `L${x + w - (i + 0.5) * tw} ${y + h + 4} L${x + w - (i + 1) * tw} ${y + h}`).join(" ")
    : "";
  const d = tear
    ? `M${x + 3} ${y} H${x + w - 3} Q${x + w} ${y} ${x + w} ${y + 3} V${y + h} ${bottom} V${y + 3} Q${x} ${y} ${x + 3} ${y} Z`
    : "";
  return (
    <g>
      {tear
        ? <path d={d} style={{ fill: "var(--panel)", stroke: ink(55) }} strokeWidth={1} strokeLinejoin="round" />
        : <rect x={x} y={y} width={w} height={h} rx={4} style={{ fill: "var(--panel)", stroke: ink(55) }} strokeWidth={1} />}
      {children}
    </g>
  );
}

/** A leader: the hairline that ties a card to the machine it belongs to, ending in a dot on the machine. */
export function Leader({ from, to }: { from: Pt; to: Pt }) {
  return (
    <g>
      <path d={path([from, to])} style={{ fill: "none", stroke: ink(55) }} strokeWidth={1} />
      <circle cx={to[0]} cy={to[1]} r={2.2} style={{ fill: "var(--ink)" }} />
    </g>
  );
}

/** A probability as a bar on a card, with the policy's threshold as a tick when it has one. */
export function Meter({ x, y, w, p, t, h = 4, quiet = false }: { x: number; y: number; w: number; p: number; t?: number | null; h?: number; quiet?: boolean }) {
  return (
    <g>
      <rect x={x} y={y} width={w} height={h} rx={h / 2} style={{ fill: ink(10) }} />
      <rect x={x} y={y} width={Math.max(h, w * p)} height={h} rx={h / 2} style={{ fill: quiet ? ink(38) : "var(--ink)" }} />
      {t != null ? <rect x={x + w * t - 0.75} y={y - 2.5} width={1.5} height={h + 5} rx={0.75} style={{ fill: "var(--ink)" }} /> : null}
    </g>
  );
}
