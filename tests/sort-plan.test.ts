import { describe, expect, it } from "vitest";
import { sortPlan } from "@/components/landing/sort-plan";
import { CAMBER_SEMIBOLD } from "@/components/landing/type-metrics";

/** The hero's "sorted": three rounds of neighbor swaps, as src/components/landing/SortedWord.tsx runs them. */

const WORD = [..."sorted"];
const plan = sortPlan("sorted", [[0, 2, 4], [1, 3], [0, 2, 4]]);
const home = WORD.map((_, i) => WORD.slice(0, i).reduce((w, ch) => w + CAMBER_SEMIBOLD[ch], 0));
/** The letters before round `r` (0 is the first), ordered by where they stand. */
const standing = (r: number) => plan.map((p, i) => ({ ch: p.ch, x: home[i] + p.offsets[r] })).sort((a, b) => a.x - b.x);

describe("sortPlan", () => {
  it("keeps the letters in reading order, so the markup reads the word", () => {
    expect(plan.map((p) => p.ch).join("")).toBe("sorted");
  });

  it("starts shuffled, and each round swaps neighbors until the word is spelled", () => {
    expect([0, 1, 2].map((r) => standing(r).map((l) => l.ch).join(""))).toEqual(["todser", "otsdre", "ostrde"]);
  });

  it("stands the letters edge to edge before every round, so none overlap at rest", () => {
    for (const r of [0, 1, 2]) {
      let run = 0;
      for (const { ch, x } of standing(r)) {
        expect(x).toBeCloseTo(run, 9);
        run += CAMBER_SEMIBOLD[ch];
      }
    }
  });
});
