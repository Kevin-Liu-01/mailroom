import type { ReactNode } from "react";
import { Floor, IsoBox, Patterns, Plate, Socket, Wire, faceLeft, ink, iso, path, viewBox } from "./iso";
import { Bin, Card, Tower } from "./parts";

/*
 * One small object for each promise in the trust block, drawn with the landing's kit. Each stands on the same floor
 * tile in the same frame, so the four sit at one scale and their sentences line up. They only illustrate the sentence
 * beside them, so they are hidden from assistive technology.
 */

const TILE = { u0: -54, v0: -46, u1: 54, v1: 46 };
const FRAME = { x: -94, y: -114, w: 188, h: 172 };
const seam = "color-mix(in srgb, var(--page) 55%, transparent)";

function Art({ prefix, children }: { prefix: string; children: ReactNode }) {
  return (
    <svg viewBox={viewBox(FRAME)} className="block h-auto w-full overflow-visible" aria-hidden="true" focusable="false">
      <Patterns prefix={prefix} />
      <Floor prefix={prefix} {...TILE} radius={12} />
      {children}
    </svg>
  );
}

/** The mail stays in its Gmail bin; only a slip of its metadata leaves. */
export function StaysArt() {
  const cu = -16, cv = 4, h = 40;
  const slip = { x: 24, y: -98, w: 64, h: 40 };
  const lift = iso(cu - 2, cv - 4, h + 12);
  return (
    <Art prefix="trust-stays">
      <Bin cu={cu} cv={cv} half={32} h={h} brands={["chase", "amazon", "github"]} prefix="trust-stays" label="Gmail" />
      <path d={path([lift, [slip.x + 8, slip.y + slip.h]])} style={{ fill: "none", stroke: ink(60) }} strokeWidth={1.1} strokeDasharray="2.5 3" />
      <Card x={slip.x} y={slip.y} w={slip.w} h={slip.h}>
        {[44, 36, 24].map((w, k) => <rect key={w} x={slip.x + 9} y={slip.y + 16 + k * 7} width={w} height={2.4} rx={1.2} style={{ fill: ink(50) }} />)}
      </Card>
      <Plate x={slip.x + slip.w / 2} y={slip.y} text="Metadata" size={10} />
    </Art>
  );
}

/** The tokens sit in a safe, sealed with AES-256-GCM: the door, its dial and its handle on the near face. */
export function SafeArt() {
  const half = 30, H = 50;
  return (
    <Art prefix="trust-safe">
      <IsoBox u0={-half} u1={half} v0={-half} v1={half} h={H} tone="dark" shadow weight={1.5}>
        <g transform={faceLeft(-half, half, H)} style={{ fill: "none", stroke: seam }}>
          <rect x={5} y={5} width={2 * half - 10} height={H - 10} rx={2} strokeWidth={1.2} />
          <circle cx={38} cy={H / 2} r={8} strokeWidth={1.6} />
          <path d={`M38 ${H / 2} V${H / 2 - 6}`} strokeWidth={1.6} strokeLinecap="round" />
          <path d={`M17 ${H / 2 - 7} V${H / 2 + 7}`} strokeWidth={3} strokeLinecap="round" />
        </g>
      </IsoBox>
      <Plate x={0} y={iso(-half, -half, H)[1] - 18} text="AES-256-GCM" size={10} />
    </Art>
  );
}

/** Trash: the hatched bin, which keeps what it holds for 30 days. */
export function HatchArt() {
  return (
    <Art prefix="trust-hatch">
      <Bin cu={-10} cv={0} half={32} h={40} brands={["google", "okta", "apple"]} trash prefix="trust-hatch" label="Trash" tag="30 days" />
    </Art>
  );
}

/** Disconnected: the sorter's socket stands empty, and its wire lies on the floor carrying nothing. */
export function UnpluggedArt() {
  const t = { cu: -22, cv: -10, half: 22, h: 72 };
  const socket = iso(t.cu + t.half, t.cv, 48);
  // The plug lies on the floor in front of the face it was pulled from, its prongs still pointing at the socket.
  const plug = { u0: 18, u1: 32, v0: -15, v1: -5, h: 8 };
  const prong = (v: number) => path([iso(plug.u0, v, 4), iso(plug.u0 - 7, v, 4)]);
  const from = iso(plug.u1, (plug.v0 + plug.v1) / 2, 4);
  const to = iso(54, -22, 0);
  return (
    <Art prefix="trust-plug">
      <Tower cu={t.cu} cv={t.cv} half={t.half} h={t.h} />
      <Socket at={socket} />
      <path d={`${prong(plug.v0 + 3)} ${prong(plug.v1 - 3)}`} style={{ fill: "none", stroke: "var(--ink)" }} strokeWidth={1.8} strokeLinecap="round" />
      <IsoBox {...plug} tone="dark" shadow weight={1.25} />
      <Wire d={`M${from[0]} ${from[1]} C${from[0] + 14} ${from[1] + 12} ${to[0] - 16} ${to[1] + 8} ${to[0]} ${to[1]}`} signal={false} />
    </Art>
  );
}
