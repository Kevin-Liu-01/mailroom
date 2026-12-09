import type { CSSProperties, ReactNode } from "react";
import { BrandGlyph, type BrandId } from "./Brand";

/**
 * The drawing kit for the landing's mailroom. Points live in a (u, v, z) space: u runs down-right on screen, v runs
 * down-left, z rises. Every fill is a color-mix of theme tokens, so the art follows the light and dark palettes
 * without a second set of colors. Objects are isometric; anything a reader has to read stands upright, on a plate or a
 * paper card, so no line of text is ever skewed.
 */
export const COS = 0.866;
export const SIN = 0.5;
export type Pt = readonly [number, number];
export type Box = { x: number; y: number; w: number; h: number };

export function iso(u: number, v: number, z = 0): Pt {
  return [(u - v) * COS, (u + v) * SIN - z];
}
const r = (n: number) => Math.round(n * 10) / 10;
export const poly = (points: readonly Pt[]) => points.map(([x, y]) => `${r(x)},${r(y)}`).join(" ");
export const path = (points: readonly Pt[]) => points.map(([x, y], i) => `${i ? "L" : "M"}${r(x)} ${r(y)}`).join(" ");

/** A transform that maps local x along u and local y along v onto the horizontal plane at height z, anchored at (u, v). */
export function plane(u: number, v: number, z: number): string {
  const [x, y] = iso(u, v, z);
  return `matrix(${COS} ${SIN} ${-COS} ${SIN} ${r(x)} ${r(y)})`;
}
/** On a v = const face (the near left face): local x runs along u, local y runs down. */
export function faceLeft(u: number, v: number, z: number): string {
  const [x, y] = iso(u, v, z);
  return `matrix(${COS} ${SIN} 0 1 ${r(x)} ${r(y)})`;
}
/** The smallest box around a set of points, grown by a margin on every side. */
export function fit(points: readonly Pt[], pad = 12): Box {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const [x, y] of points) { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); }
  return { x: r(x0 - pad), y: r(y0 - pad), w: r(x1 - x0 + 2 * pad), h: r(y1 - y0 + 2 * pad) };
}
export const viewBox = (b: Box) => `${b.x} ${b.y} ${b.w} ${b.h}`;

const mix = (a: string, pct: number, b = "transparent") => `color-mix(in srgb, ${a} ${pct}%, ${b})`;
export const ink = (pct: number, base = "transparent") => mix("var(--ink)", pct, base);

type Faces = { top: CSSProperties; left: CSSProperties; right: CSSProperties };
export const tones: Record<"plain" | "dark" | "paper", Faces> = {
  plain: {
    top: { fill: mix("var(--panel)", 94, "var(--page)"), stroke: ink(34) },
    left: { fill: ink(9, "var(--panel)"), stroke: ink(26) },
    right: { fill: ink(15, "var(--panel)"), stroke: ink(28) },
  },
  dark: {
    top: { fill: ink(84, "var(--panel)"), stroke: ink(100) },
    left: { fill: ink(92, "var(--panel)"), stroke: ink(100) },
    right: { fill: ink(97, "var(--panel)"), stroke: ink(100) },
  },
  /** Paper goods: letters, slips and stacks of mail. White faces with a firm ink edge. */
  paper: {
    top: { fill: "var(--panel)", stroke: ink(80) },
    left: { fill: ink(6, "var(--panel)"), stroke: ink(80) },
    right: { fill: ink(14, "var(--panel)"), stroke: ink(80) },
  },
};
const shadowStyle: CSSProperties = { fill: ink(7) };

/*
 * Type. Three voices, all upright:
 * - stencil: what is painted on a machine or a plate, in Berkeley Mono, bold, capitals, letter-spaced;
 * - data: what Gmail and Jev read and write (queries, figures), in Berkeley Mono as written;
 * - words: what a person wrote (a search, a subject line), in Camber.
 */
export const svgText: CSSProperties = { fill: "var(--ink)", fontFamily: "var(--font-mono)", fontWeight: 700, letterSpacing: 1.2, textTransform: "uppercase" };
export const dataText: CSSProperties = { fill: "var(--ink)", fontFamily: "var(--font-mono)", fontWeight: 400, letterSpacing: 0 };
export const muted = "var(--muted)";

/** How wide a line of Berkeley Mono runs: 0.6em a character, plus tracking between characters. */
export const monoWidth = (text: string, size: number, tracking = 0) => text.length * (0.6 * size + tracking) - tracking;

/**
 * The textures a drawing may use, all in ink: a diagonal hatch (Trash, and only Trash), a dot screen, and the floor's
 * dot screen laid in the floor's own plane so it recedes with it. Give each SVG its own prefix.
 */
export function Patterns({ prefix }: { prefix: string }) {
  return (
    <defs>
      <pattern id={`${prefix}-hatch`} width={6} height={6} patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
        <line x1={0} y1={0} x2={0} y2={6} style={{ stroke: ink(60) }} strokeWidth={1.2} />
      </pattern>
      <pattern id={`${prefix}-dots`} width={5} height={5} patternUnits="userSpaceOnUse">
        <circle cx={1.2} cy={1.2} r={0.9} style={{ fill: ink(60) }} />
      </pattern>
      <pattern id={`${prefix}-floor`} width={10} height={10} patternUnits="userSpaceOnUse">
        <circle cx={5} cy={5} r={1.15} style={{ fill: ink(42) }} />
      </pattern>
    </defs>
  );
}

/**
 * A closed outline through `points` with every corner rounded by `radius`, or by half the shorter edge beside it when
 * that edge is too short.
 */
export function roundedPath(points: readonly Pt[], radius: number): string {
  const n = points.length;
  const toward = (a: Pt, b: Pt, d: number): Pt => {
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    return [a[0] + ((b[0] - a[0]) * d) / len, a[1] + ((b[1] - a[1]) * d) / len];
  };
  let d = "";
  for (let i = 0; i < n; i++) {
    const prev = points[(i + n - 1) % n], at = points[i], next = points[(i + 1) % n];
    const rr = Math.min(radius, Math.hypot(prev[0] - at[0], prev[1] - at[1]) / 2, Math.hypot(next[0] - at[0], next[1] - at[1]) / 2);
    const a = toward(at, prev, rr), b = toward(at, next, rr);
    d += `${i ? "L" : "M"}${r(a[0])} ${r(a[1])} Q${r(at[0])} ${r(at[1])} ${r(b[0])} ${r(b[1])} `;
  }
  return `${d}Z`;
}

type FloorRect = { u0: number; v0: number; u1: number; v1: number };
/**
 * A floor slab, screened with dots in its own plane, with rounded corners. Give it a rectangle (u0..u1 by v0..v1) or
 * the corners of any outline in (u, v), such as the staircase a belt line stands on.
 */
export function Floor({ prefix, z = 0, radius = 12, ...shape }: { prefix: string; z?: number; radius?: number } & (FloorRect | { points: readonly Pt[] })) {
  const pts: readonly Pt[] = "points" in shape ? shape.points : [[shape.u0, shape.v0], [shape.u1, shape.v0], [shape.u1, shape.v1], [shape.u0, shape.v1]];
  const d = roundedPath(pts, radius);
  return (
    <g transform={plane(0, 0, z)}>
      <path d={d} style={{ fill: ink(5) }} />
      <path d={d} fill={`url(#${prefix}-floor)`} />
      <path d={d} style={{ fill: "none", stroke: ink(32) }} strokeWidth={1} vectorEffect="non-scaling-stroke" strokeLinejoin="round" />
    </g>
  );
}

type BoxProps = {
  u0: number; v0: number; u1: number; v1: number;
  z?: number; h: number;
  tone?: keyof typeof tones;
  shadow?: boolean;
  /** outline weight in px (non-scaling) */
  weight?: number;
  /** fills that replace a face's tone, such as a hatch */
  fill?: Partial<Record<keyof Faces, string>>;
  children?: ReactNode;
};

/** A box drawn as its three visible faces: left (+v), right (+u), and top. Children paint on top of it. */
export function IsoBox({ u0, v0, u1, v1, z = 0, h, tone = "plain", shadow = false, weight = 1, fill, children }: BoxProps) {
  const t = tones[tone];
  const top = z + h;
  const stroke = { strokeWidth: weight, vectorEffect: "non-scaling-stroke" as const, strokeLinejoin: "round" as const };
  const face = (k: keyof Faces) => (fill?.[k] ? { ...t[k], fill: fill[k] } : t[k]);
  return (
    <g>
      {shadow ? <Shadow u0={u0} v0={v0} u1={u1} v1={v1} z={z} /> : null}
      <polygon points={poly([iso(u0, v1, top), iso(u1, v1, top), iso(u1, v1, z), iso(u0, v1, z)])} style={face("left")} {...stroke} />
      <polygon points={poly([iso(u1, v0, top), iso(u1, v1, top), iso(u1, v1, z), iso(u1, v0, z)])} style={face("right")} {...stroke} />
      <polygon points={poly([iso(u0, v0, top), iso(u1, v0, top), iso(u1, v1, top), iso(u0, v1, top)])} style={face("top")} {...stroke} />
      {children}
    </g>
  );
}

/** The soft shadow a box casts down and to the right of its footprint. */
export function Shadow({ u0, v0, u1, v1, z = 0, d = 8 }: { u0: number; v0: number; u1: number; v1: number; z?: number; d?: number }) {
  return <polygon points={poly([iso(u0 + 5, v0 + 5, z), iso(u1 + d + 3, v0 + 5, z), iso(u1 + d + 3, v1 + d + 3, z), iso(u0 + 5, v1 + d + 3, z)])} style={shadowStyle} />;
}

/**
 * A wire: an ink line over a halo in the ground's color, so it reads as passing in front of whatever it crosses. A
 * signal rides it in the direction the path is drawn, unless `signal` is off.
 */
export function Wire({ d, signal = true }: { d: string; signal?: boolean }) {
  return (
    <>
      <path className="wire-halo" d={d} />
      <path className="wire" d={d} />
      {signal ? <path className="signal" d={d} /> : null}
    </>
  );
}

/** A socket where a wire leaves a face. */
export function Socket({ at }: { at: Pt }) {
  return (
    <g>
      <circle cx={at[0]} cy={at[1]} r={4.4} style={{ fill: "var(--page)", stroke: ink(70) }} strokeWidth={1} />
      <circle cx={at[0]} cy={at[1]} r={1.7} style={{ fill: "var(--ink)" }} />
    </g>
  );
}

/** A plate's size: its stenciled text plus a margin at each end, and 1.65 times the type size tall. */
export function plateSize(text: string, size = 12) {
  const track = size * 0.117;
  return { w: Math.round(monoWidth(text, size, track) + size * 1.7), h: Math.round(size * 1.65), track };
}

/**
 * An upright plate, centered on (x, y): the name of a bin, a label or a rule, stenciled. Ink plates name things;
 * paper plates add a note to the ink plate above them.
 */
export function Plate({ x, y, text, tone = "ink", size = 12 }: { x: number; y: number; text: string; tone?: "ink" | "paper"; size?: number }) {
  const { w, h, track } = plateSize(text, size);
  const ink_ = tone === "ink";
  return (
    <g transform={`translate(${r(x)} ${r(y)})`}>
      <rect x={-w / 2} y={-h / 2} width={w} height={h} rx={Math.min(3, h / 6)} style={{ fill: ink_ ? "var(--ink)" : "var(--page)", stroke: ink_ ? "var(--page)" : "var(--ink)" }} strokeWidth={1.4} />
      <text x={0} y={size * 0.36} textAnchor="middle" style={{ ...svgText, fill: ink_ ? "var(--page)" : "var(--ink)", fontSize: size, letterSpacing: track }}>{text}</text>
    </g>
  );
}

/** What a thing is called where it stands: its name on an ink plate, and a paper tag under it when it has one. */
export type Sign = { at: Pt; text: string; tag?: string };
const TAG_SIZE = 10;
const signRows = ({ text, tag }: Sign) => ({ name: tag ? -11 : 0, tag: 10, pivot: tag ? 10 : 0, nameSize: plateSize(text), tagSize: tag ? plateSize(tag, TAG_SIZE) : null });

/**
 * A sign, centered on `at`. `grow` draws it larger, plate, type and edge alike, for a drawing shown so small that its
 * signs would not read. It grows about its bottom row, so a tag stays where it hangs and its name rises above it,
 * away from any sign below.
 */
export function NamePlate({ at, text, tag, grow = 1 }: Sign & { grow?: number }) {
  const rows = signRows({ at, text, tag });
  const [x, y] = grow === 1 ? at : [0, -rows.pivot];
  const sign = (
    <g>
      <Plate x={x} y={y + rows.name} text={text} />
      {tag ? <Plate x={x} y={y + rows.tag} text={tag} tone="paper" size={TAG_SIZE} /> : null}
    </g>
  );
  return grow === 1 ? sign : <g transform={`translate(${r(at[0])} ${r(at[1] + rows.pivot)}) scale(${grow})`}>{sign}</g>;
}

/** The top left and bottom right corners of a sign drawn at `grow`. */
export function signCorners(sign: Sign, grow = 1): Pt[] {
  const { name, tag, pivot, nameSize, tagSize } = signRows(sign);
  const half = (Math.max(nameSize.w, tagSize?.w ?? 0) / 2) * grow;
  const top = name - nameSize.h / 2;
  const bottom = tagSize ? tag + tagSize.h / 2 : nameSize.h / 2;
  const [x, y] = [sign.at[0], sign.at[1] + pivot];
  return [[x - half, y + (top - pivot) * grow], [x + half, y + (bottom - pivot) * grow]];
}

/** A flat envelope lying on the plane at height z, with its flap drawn on the top face. `mark` is drawn on that face too, in plane-local coordinates (x along u, y along v). */
export function Envelope({ u, v, z = 0, w = 30, d = 20, weight = 1, mark }: { u: number; v: number; z?: number; w?: number; d?: number; weight?: number; mark?: ReactNode }) {
  return (
    <IsoBox u0={u} v0={v} u1={u + w} v1={v + d} z={z} h={3} weight={weight} tone="paper">
      <g transform={plane(u, v, z + 3)}>
        <path d={`M0.5 0.5 L${w / 2} ${d * 0.5} L${w - 0.5} 0.5`} style={{ fill: "none", stroke: ink(55) }} strokeWidth={1.1} strokeLinejoin="round" />
        {mark}
      </g>
    </IsoBox>
  );
}

/** A standing letter: a vertical card in the u/z plane with a flap and the sender's mark as its seal. */
export function StandingLetter({ u, v, z0 = 0, w, h, brand }: { u: number; v: number; z0?: number; w: number; h: number; brand: BrandId }) {
  const pts: Pt[] = [iso(u, v, z0), iso(u + w, v, z0), iso(u + w, v, z0 + h), iso(u, v, z0 + h)];
  const flap = w * 0.5;
  const s = Math.min(16, Math.max(8, w * 0.34));
  return (
    <g>
      <polygon points={poly(pts)} style={{ fill: "var(--panel)", stroke: ink(82) }} strokeWidth={1.25} strokeLinejoin="round" />
      <path d={path([iso(u, v, z0 + h), iso(u + w / 2, v, z0 + h - flap), iso(u + w, v, z0 + h)])} style={{ fill: "none", stroke: ink(62) }} strokeWidth={1.1} strokeLinejoin="round" />
      <g transform={faceLeft(u + w / 2 - s / 2, v, z0 + h - flap + s / 2 + 1)}>
        <rect x={-2.5} y={-2.5} width={s + 5} height={s + 5} rx={2.5} style={{ fill: "var(--panel)", stroke: ink(35) }} strokeWidth={0.9} />
        <BrandGlyph id={brand} x={0} y={0} size={s} />
      </g>
    </g>
  );
}

/** A letter riding a path, carrying its sender's mark. Hidden when motion is reduced; the still frame carries the story. */
export function FlyingLetter({ d, begin = "0s", dur, brand, size = 1 }: { d: string; begin?: string; dur: string; brand?: BrandId; size?: number }) {
  const w = 28 * size;
  const h = 19 * size;
  return (
    <g className="travel">
      <g transform={`translate(${-w / 2} ${-h / 2})`}>
        <rect width={w} height={h} rx={1.5} style={{ fill: "var(--panel)", stroke: "var(--ink)" }} strokeWidth={1.5} />
        <path d={`M0.8 1.3 L${w / 2} ${h * 0.42} L${w - 0.8} 1.3`} style={{ fill: "none", stroke: "var(--ink)" }} strokeWidth={1.2} />
        {brand ? <BrandGlyph id={brand} x={w / 2 - 4.5 * size} y={h * 0.45} size={9 * size} /> : null}
      </g>
      <animateMotion dur={dur} begin={begin} repeatCount="indefinite" path={d} rotate="0" />
    </g>
  );
}

/** The JEV stamp: a paper label with a perforated edge on a top face, centered at (u, v). */
export function Stamp({ u, v, z, size = 1 }: { u: number; v: number; z: number; size?: number }) {
  const w = 60 * size;
  const h = 44 * size;
  return (
    <g transform={plane(u, v, z)}>
      <rect x={-w / 2} y={-h / 2} width={w} height={h} rx={5 * size} style={{ fill: ink(8, "var(--page)"), stroke: ink(75) }} strokeWidth={1.2} strokeDasharray={`${2.6 * size} ${2.6 * size}`} />
      <text x={0} y={1.5 * size} textAnchor="middle" dominantBaseline="middle" style={{ ...svgText, fontSize: 20 * size, letterSpacing: 2 * size }}>JEV</text>
      <text x={0} y={16.5 * size} textAnchor="middle" style={{ ...svgText, fontSize: 6.5 * size, letterSpacing: 1.8 * size }}>SORTER</text>
    </g>
  );
}
