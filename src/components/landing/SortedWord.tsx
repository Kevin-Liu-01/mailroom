import type { CSSProperties } from "react";
import { sortPlan } from "./sort-plan";

/** Three rounds of swaps between neighbors, as an odd-even sorting network runs them. globals.css times three rounds. */
const ROUNDS = [[0, 2, 4], [1, 3], [0, 2, 4]];
const PLAN = sortPlan("sorted", ROUNDS);

/**
 * The hero's "sorted", sorting itself: its letters start shuffled and trade places with their neighbors in three
 * rounds. The markup keeps the letters in reading order and only transforms move them, so search and copy get
 * "sorted", nothing around the word shifts, and the word rests sorted when motion is reduced. Chrome names letters
 * set as inline blocks one by one, so the heading that holds this word needs a `label`.
 */
export function SortedWord() {
  return (
    <span className="sort-word">
      {PLAN.map(({ ch, offsets, moves }, i) => {
        const style: Record<string, string> = {};
        offsets.forEach((x, r) => { style[`--x${r + 1}`] = `${+x.toFixed(3)}em`; });
        moves.forEach((m, r) => { style[`--m${r + 1}`] = String(m); });
        return <span key={i} style={style as CSSProperties}>{ch}</span>;
      })}
    </span>
  );
}
