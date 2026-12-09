import { describe, expect, it } from "vitest";
import { type LaneLetter, SORTED, lanePlan } from "@/components/landing/sort-lanes";
import { CAMBER_FALLBACK_EM, CAMBER_SEMIBOLD } from "@/components/landing/type-metrics";

/** The hero's "sorted" sorts itself in two lanes (src/components/landing/sort-lanes.ts). */

const advance = (ch: string) => CAMBER_SEMIBOLD[ch] ?? CAMBER_FALLBACK_EM;
/** Each letter where it starts, in em from the start of the word: its place plus its offset. */
function starts(plan: LaneLetter[]) {
  let x = 0;
  return plan.map(({ ch, from }) => {
    const at = { ch, x: x + from };
    x += advance(ch);
    return at;
  });
}

describe("lanePlan", () => {
  it("starts the letters side by side in the start's order", () => {
    const order = starts(lanePlan("sorted", "otsdre")).sort((a, b) => a.x - b.x);
    expect(order.map(({ ch }) => ch).join("")).toBe("otsdre");
    expect(order[0].x).toBeCloseTo(0, 9);
    for (let k = 1; k < order.length; k++) expect(order[k].x).toBeCloseTo(order[k - 1].x + advance(order[k - 1].ch), 9);
  });

  it("sends a letter that travels right up and a letter that travels left down", () => {
    for (const { from, up } of lanePlan("sorted", "otsdre")) expect(up).toBe(from < 0);
  });

  it("keeps repeated letters in their order", () => {
    const at = starts(lanePlan("noon", "onno"));
    expect(at[0].x).toBeLessThan(at[3].x);
    expect(at[1].x).toBeLessThan(at[2].x);
  });

  it("refuses a start that does not hold the word's letters", () => {
    expect(() => lanePlan("sorted", "sorter")).toThrow();
    expect(() => lanePlan("sorted", "sorte")).toThrow();
  });
});

describe("the hero's sorted", () => {
  it("moves every letter", () => {
    for (const { from } of SORTED) expect(Math.abs(from)).toBeGreaterThan(0.25);
  });

  it("starts each lane's letters in their order, so no letter passes another in its lane", () => {
    const at = starts(SORTED);
    for (const up of [true, false]) {
      const lane = at.filter((_, i) => SORTED[i].up === up);
      for (let k = 1; k < lane.length; k++) expect(lane[k].x).toBeGreaterThan(lane[k - 1].x);
    }
  });
});
