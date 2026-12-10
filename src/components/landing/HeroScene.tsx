import { Fragment, type ReactNode } from "react";
import { Envelope, Floor, FlyingLetter, NamePlate, Patterns, Socket, Wire, fit, ink, iso, path, poly, signCorners, viewBox, type Pt, type Sign } from "./iso";
import { Belt, Bin, Crate, Tower, binPlateAt } from "./parts";
import { BrandGlyph, type BrandId } from "./Brand";

/**
 * The hero: mail rides a belt into the JEV sorter tower. One row of sockets on the tower's right face feeds five
 * wires at the same height; far bins ride the inner rails so no wire ever crosses another. Behind the near bins
 * sits the archive, a depot of closed crates in two rows of three. The waiting stack is the inbox. Every letter
 * carries the mark of who sent it. The viewBox is computed from the geometry, so nothing clips.
 *
 * The room is drawn once, in layers, and shown through `<use>` in two frames. From `sm` up each sign stands in the
 * layer it names, so a nearer bin passes in front of a farther bin's sign. A phone sees the room edge to edge in a
 * tight frame, with every sign PHONE_GROW times larger and in front of the whole room, where nothing can cover it.
 */
type BinSpec = { label: string; brands: BrandId[]; trash?: boolean; tag?: string };
const BINS: BinSpec[] = [
  { label: "Work", brands: ["slack", "notion", "figma"] },
  { label: "Receipts", brands: ["amazon", "doordash", "ubereats"] },
  { label: "Newsletters", brands: ["substack", "nytimes", "medium"] },
  { label: "Social Media", brands: ["linkedin", "instagram", "youtube"] },
  { label: "Trash", brands: ["google", "okta", "apple"], trash: true, tag: "30 days" },
];

const TOWER = 42;           // half footprint of the sorter
const TOWER_H = 116;
const HALF = 38;            // half footprint of a bin
const BIN_H = 52;           // wall height
const STEP = 98;            // bin spacing along -v (the row climbs up and to the right)
const RACK_U = 160;         // every bin is centred on this u
const RACK_V0 = 52;         // nearest bin, v
const PORT_Z = 96;          // every wire leaves the tower at this height: one straight row of sockets along the face
const DROP_Z = BIN_H + 12;  // where the Work wire ends: just above the pile, over the front of its opening
const BELT_FAR = 122;       // where the belt starts
const railU = (j: number) => 178 - 12 * j; // far bins take the inner rails, near bins the outer ones
/**
 * A drop from an inner rail hangs further back in its bin, and the ground there sits higher on screen, so a drop that
 * ended at Work's height would read as stopping short. Ending each one this much lower keeps every wire at the same
 * apparent depth inside its own bin.
 */
const dropZ = (ru: number) => DROP_Z + (ru - railU(0)) / 2;
const DEPOT_ROWS = 2;       // rows of crates behind the rack
const DEPOT_COLS = 3;       // crates per row, behind the nearest bins
const DEPOT_STEP = 92;      // how far back each row sits
const CRATE_HALF = 34;      // half footprint of a crate
const CRATE_H = 40;         // crate height, lower than a bin so the rack stays in front
/** How much larger the signs stand on a phone: at 390px wide their type sets at about 10px, like the page's own plates. */
const PHONE_GROW = 1.6;

const LABEL = "Isometric mailroom: letters stamped with sender logos wait in the Inbox, ride a belt into the JEV sorter tower and travel along five wires into open bins labeled Work, Receipts, Newsletters and Social Media, and a hatched Trash bin that holds sign-in codes for 30 days. Behind the bins, two rows of closed crates hold the Archive.";

type Placed = BinSpec & { cv: number; wire: string; length: number; port: Pt; railU: number };

function layout(): Placed[] {
  return BINS.map((bin, j) => {
    const cv = RACK_V0 - STEP * j;
    const q = 30 - 15 * j;   // socket position along the tower's right face, front to back
    const ru = railU(j);
    const pts: Pt[] = [iso(TOWER, q, PORT_Z), iso(ru, q, PORT_Z), iso(ru, cv, PORT_Z), iso(ru, cv, dropZ(ru))];
    const length = ru - TOWER + Math.abs(cv - q) + (PORT_Z - dropZ(ru));
    return { ...bin, cv, wire: path(pts), length, port: pts[0], railU: ru };
  });
}

type CrateSpec = { cu: number; cv: number };

/** Closed crates behind the rack, half a bay over from the bins, so each one shows between two bin corners. */
function depot(): CrateSpec[] {
  const crates: CrateSpec[] = [];
  for (let i = 1; i <= DEPOT_ROWS; i++) for (let j = 1; j <= DEPOT_COLS; j++) crates.push({ cu: RACK_U - DEPOT_STEP * i, cv: RACK_V0 - STEP * j - STEP / 2 });
  return crates.sort((a, b) => a.cu + a.cv - (b.cu + b.cv)); // far to near, so nearer crates paint over farther ones
}

/**
 * One floor under the whole room: the belt bay in front of the tower, the depot behind it and the rack to its right,
 * so the crates stand on the same ground as the bins.
 */
function floor(farV: number): Pt[] {
  const left = -TOWER - 28, near = BELT_FAR + 46, bay = TOWER + 16;
  const rack0 = RACK_U - HALF - 16, rack1 = RACK_U + HALF + 16, rackNear = RACK_V0 + HALF + 16, rackFar = farV - HALF - 16;
  const depotFar = RACK_V0 - STEP * DEPOT_COLS - STEP / 2 - CRATE_HALF - 14;
  return [[left, near], [bay, near], [bay, rackNear], [rack1, rackNear], [rack1, rackFar], [rack0, rackFar], [rack0, depotFar], [left, depotFar]];
}

/** A layer of the room, painted in order, and the sign that stands in front of it. */
type Layer = { id: string; art: ReactNode; sign?: Sign };

function room() {
  const bins = layout();
  const crates = depot();
  const far = bins[bins.length - 1];
  const ground = floor(far.cv);
  // Two signs name what the room already holds: the inbox over the waiting stack, the archive over the depot's far crate.
  const inbox: Pt = [iso(-6, BELT_FAR + 22, 0)[0] - 12, iso(0, BELT_FAR + 22, 46)[1]];
  const backCrate = crates[0];
  const archive = iso(backCrate.cu, backCrate.cv, CRATE_H + 44);
  const beltPath = path([iso(0, BELT_FAR - 6, 9), iso(0, TOWER + 2, 9)]);
  const stack: { du: number; dv: number; brand: BrandId }[] = [
    { du: 0, dv: 0, brand: "chase" }, { du: 2, dv: -1, brand: "uber" }, { du: -1, dv: 1, brand: "spotify" }, { du: 1, dv: 0, brand: "linkedin" },
  ];
  const beltMail: { brand: BrandId; begin: string }[] = [{ brand: "amazon", begin: "0s" }, { brand: "chase", begin: "1.5s" }, { brand: "linkedin", begin: "3s" }];
  const seam = "color-mix(in srgb, var(--page) 24%, transparent)";

  const layers: Layer[] = [
    {
      // the depot, behind everything, far to near
      id: "hero-room-depot",
      art: <><Floor prefix="hero" points={ground} />{crates.map((c) => <Crate key={`${c.cu}:${c.cv}`} cu={c.cu} cv={c.cv} half={CRATE_HALF} h={CRATE_H} />)}</>,
      sign: { at: archive, text: "Archive" },
    },
    {
      // the sorter tower (the belt's mouth on the near left face and the seam the socket row sits on), the intake belt and the waiting stack
      id: "hero-room-intake",
      art: (
        <>
          <Tower cu={0} cv={0} half={TOWER} h={TOWER_H}>
            <polygon points={poly([iso(-16, TOWER, 14), iso(16, TOWER, 14), iso(16, TOWER, 0), iso(-16, TOWER, 0)])} style={{ fill: "var(--page)", stroke: ink(70) }} strokeWidth={1} />
            <path d={path([iso(TOWER, -TOWER, PORT_Z), iso(TOWER, TOWER, PORT_Z)])} style={{ fill: "none", stroke: seam }} strokeWidth={1} />
          </Tower>
          <Belt from={[0, TOWER + 2]} to={[0, BELT_FAR]} />
          <Wire d={beltPath} />
          {stack.map(({ du, dv, brand }, i) => (
            <Envelope key={brand} u={-15 + du} v={BELT_FAR + 12 + dv} z={i * 3.5} weight={1.25} mark={i === stack.length - 1 ? <BrandGlyph id={brand} x={11.5} y={7} size={7} /> : undefined} />
          ))}
        </>
      ),
      sign: { at: inbox, text: "Inbox" },
    },
    { id: "hero-room-belt", art: beltMail.map((m) => <FlyingLetter key={m.brand} d={beltPath} brand={m.brand} begin={m.begin} dur="4.5s" />) },
    // the bins, far to near
    ...bins.map((b, j) => ({
      id: `hero-room-bin-${j}`,
      art: <Bin cu={RACK_U} cv={b.cv} half={HALF} h={BIN_H} brands={b.brands} trash={b.trash} prefix="hero" />,
      sign: { at: binPlateAt({ cu: RACK_U, cv: b.cv, half: HALF, h: BIN_H }), text: b.label, tag: b.tag },
    })).reverse(),
    {
      // wires, above everything they cross, starting at the socket row, and the letters in flight
      id: "hero-room-wires",
      art: (
        <>
          <g>{bins.map((b) => <Wire key={b.label} d={b.wire} />)}</g>
          {bins.map((b) => <Socket key={b.label} at={b.port} />)}
          {bins.map((b, j) => <FlyingLetter key={b.label} d={b.wire} brand={b.brands[0]} begin={`${j * 0.7}s`} dur={`${(1.4 + b.length / 105).toFixed(2)}s`} />)}
        </>
      ),
    },
  ];

  // Everything the room covers, its signs aside.
  const drawn: Pt[] = [
    ...ground.map(([u, v]) => iso(u, v)),
    iso(-TOWER, -TOWER, TOWER_H), iso(TOWER, -TOWER, TOWER_H), iso(-TOWER, TOWER, TOWER_H),
    ...bins.map((b) => iso(b.railU, b.cv, PORT_Z + 16)),
    ...bins.map((b) => iso(RACK_U + HALF, b.cv, 0)),
    ...crates.flatMap((c) => [
      iso(c.cu - CRATE_HALF, c.cv - CRATE_HALF, CRATE_H), iso(c.cu + CRATE_HALF, c.cv - CRATE_HALF, CRATE_H), iso(c.cu - CRATE_HALF, c.cv + CRATE_HALF, CRATE_H),
      iso(c.cu + CRATE_HALF + 11, c.cv + CRATE_HALF + 11, 0),
    ]),
  ];
  const fitted = fit([...drawn, [inbox[0] - 36, inbox[1] - 12], [archive[0], archive[1] - 12]], 14);
  // The name plates stand out past the rack's near corner, so the box runs a little further right than the drawing.
  const wide = { ...fitted, w: fitted.w + 36 };
  const phone = fit([...drawn, ...layers.flatMap((l) => (l.sign ? signCorners(l.sign, PHONE_GROW) : []))], 10);
  return { layers, wide, phone };
}

export function HeroScene() {
  const { layers, wide, phone } = room();
  return (
    <div>
      <svg viewBox={viewBox(wide)} className="relative hidden h-auto w-full overflow-visible sm:block" role="img" aria-label={LABEL}>
        {layers.map((l) => (
          <Fragment key={l.id}>
            <use href={`#${l.id}`} />
            {l.sign ? <NamePlate {...l.sign} /> : null}
          </Fragment>
        ))}
      </svg>
      <svg viewBox={viewBox(phone)} className="relative -mx-[var(--gutter)] block h-auto w-[calc(100%+2*var(--gutter))] sm:hidden" role="img" aria-label={LABEL}>
        {layers.map((l) => <use key={l.id} href={`#${l.id}`} />)}
        {layers.map((l) => (l.sign ? <NamePlate key={l.id} {...l.sign} grow={PHONE_GROW} /> : null))}
      </svg>
      {/*
        The layers come last. Each frame takes its height from its viewBox as soon as its tag is parsed, so the hero
        row has its final height at first paint while the layers, most of the hero's markup, are still arriving. A
        <use> may point at an id further down the page.
      */}
      <svg width="0" height="0" className="absolute" aria-hidden="true" focusable="false">
        <defs>
          <Patterns prefix="hero" />
          {layers.map((l) => <g key={l.id} id={l.id}>{l.art}</g>)}
        </defs>
      </svg>
    </div>
  );
}
