import { CATEGORIES, type CategoryId, type PolicyConfig } from "@/lib/policy/schema";
import { BRANDS, BrandGlyph, CATEGORY_BRANDS, type BrandId } from "./Brand";
import { dataText, ink } from "./iso";

/*
 * The thirteen labels as the mailroom's wall of pigeonholes, the same wall as the Mailroom mark. Each hole holds
 * letters from senders that label collects, and its label sits on the holder under it with what the policy does with
 * that label. A wall has to come out square, so the last row is filled with empty holes.
 */
type Labeled = Exclude<(typeof CATEGORIES)[number], { label: null }>;
const LABELED = CATEGORIES.filter((c): c is Labeled => c.id !== "other");
const PEOPLE = ["MK", "JR", "AL"];

function tagFor(id: CategoryId, policy: PolicyConfig): string {
  const { skipInbox, protected: protectedIds, neverImportant } = policy.categories;
  if (skipInbox.includes(id)) return "Skips the inbox";
  if (protectedIds.includes(id)) return "Protected";
  if (neverImportant.includes(id)) return "Never important";
  return "Stays in the inbox";
}

// A hole, seen straight on and a little from below, so its left wall and floor show. Units are the SVG's own.
const W = 160, H = 100, DX = 12, DY = 9;
const LEAN = [-5, 1, 4];

type Sender = { brand: BrandId } | { initials: string };

/** One letter standing in a hole, leaning a little, with its sender's mark under the flap. */
function Standing({ i, sender }: { i: number; sender: Sender }) {
  const w = 60, h = 50 + (i % 2) * 6;
  const x = DX + 9 + i * 32;
  const y = H - DY / 2 - h;
  return (
    <g transform={`rotate(${LEAN[i]} ${x} ${y + h})`}>
      <rect x={x} y={y} width={w} height={h} rx={1.5} style={{ fill: "var(--panel)", stroke: ink(80) }} strokeWidth={1.2} />
      <path d={`M${x + 0.8} ${y + 1.2} L${x + w / 2} ${y + h * 0.42} L${x + w - 0.8} ${y + 1.2}`} style={{ fill: "none", stroke: ink(55) }} strokeWidth={1.1} strokeLinejoin="round" />
      {"brand" in sender
        ? <BrandGlyph id={sender.brand} x={x + w / 2 - 8.5} y={y + h * 0.5} size={17} />
        : (
          <g>
            <circle cx={x + w / 2} cy={y + h * 0.5 + 7.5} r={8} style={{ fill: "none", stroke: "var(--ink)" }} strokeWidth={1.2} />
            <text x={x + w / 2} y={y + h * 0.5 + 10.2} textAnchor="middle" style={{ ...dataText, fontSize: 7.5, fontWeight: 700 }}>{sender.initials}</text>
          </g>
        )}
    </g>
  );
}

function Hole({ senders = [] }: { senders?: Sender[] }) {
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="block h-auto w-full" aria-hidden="true">
      <rect width={W} height={H} style={{ fill: ink(4, "var(--panel)") }} />
      <rect x={DX} width={W - DX} height={11} style={{ fill: ink(7) }} />
      <polygon points={`0,0 ${DX},0 ${DX},${H - DY} 0,${H}`} style={{ fill: ink(17, "var(--panel)") }} />
      <polygon points={`0,${H} ${DX},${H - DY} ${W},${H - DY} ${W},${H}`} style={{ fill: ink(10, "var(--panel)") }} />
      <path d={`M${DX} 0 V${H - DY} H${W}`} style={{ fill: "none", stroke: ink(22) }} strokeWidth={1} />
      {senders.slice(0, 3).map((s, i) => <Standing key={i} i={i} sender={s} />)}
    </svg>
  );
}

const cell = "min-w-0 bg-panel";

export function LabelGrid({ policy }: { policy: PolicyConfig }) {
  return (
    <ul className="m-0 grid list-none grid-cols-2 gap-[2px] overflow-hidden rounded-[8px] border-[3px] border-ink bg-ink p-0 sm:grid-cols-3 lg:grid-cols-5 xl:grid-cols-7" aria-label="Thirteen Gmail labels as a wall of pigeonholes">
      {LABELED.map((c) => {
        const brands = (CATEGORY_BRANDS[c.id] ?? []).slice(0, 3);
        const senders: Sender[] = c.id === "personal" ? PEOPLE.map((initials) => ({ initials })) : brands.map((brand) => ({ brand }));
        const names = c.id === "personal" ? "people who write to you" : brands.map((b) => BRANDS[b].title).join(", ");
        return (
          <li key={c.id} className={cell}>
            <Hole senders={senders} />
            <div className="flex flex-col items-start gap-1.5 px-3 pb-3.5 pt-3">
              <span className="plate max-w-full text-[10px] tracking-[.08em]">{c.label}</span>
              <span className="text-[12.5px] leading-tight text-muted">{tagFor(c.id, policy)}<span className="sr-only">, with mail from {names}</span></span>
            </div>
          </li>
        );
      })}
      <li className={cell} aria-hidden="true"><Hole /></li>
      <li className={`${cell} hidden sm:block xl:hidden`} aria-hidden="true"><Hole /></li>
    </ul>
  );
}
