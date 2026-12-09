import type { CSSProperties } from "react";
import { SortedMetal } from "./SortedMetal";
import { SORTED } from "./sort-lanes";

/**
 * The hero's "sorted", sorting itself and then cast in steel. It first paints as "otsdre". After a beat the letters
 * bound right rise a lane and the letters bound left drop one, the lanes glide past each other until every letter
 * stands over its place, and the letters close into the line from left to right. Once the word rests SortedMetal
 * passes a light across it. The markup keeps the letters in reading order and only transforms move them, so search
 * and copy get "sorted", nothing around the word shifts, and the word rests sorted when motion is reduced. Chrome
 * names letters set as inline blocks one by one, so the heading that holds this word needs a `label`. A `still` word
 * stands sorted in steel from the start, as the share card's screenshot needs.
 */
export function SortedWord({ still = false }: { still?: boolean }) {
  return (
    <span className="sort-word" data-still={still || undefined}>
      {SORTED.map(({ ch, from, up }, i) => (
        <span key={i} data-up={up || undefined} style={{ "--from": `${+from.toFixed(3)}em`, "--i": i } as CSSProperties}>
          {ch}
        </span>
      ))}
      <SortedMetal />
    </span>
  );
}
