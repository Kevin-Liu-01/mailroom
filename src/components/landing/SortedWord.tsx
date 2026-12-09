import type { CSSProperties } from "react";
import { SortedMetal } from "./SortedMetal";
import { CAMBER_FALLBACK_EM, CAMBER_SEMIBOLD } from "./type-metrics";

/** "sorted" first paints with its halves the wrong way round, as "tedsor". */
const BACK = "sor";
const FRONT = "ted";
const width = (s: string) => [...s].reduce((w, ch) => w + (CAMBER_SEMIBOLD[ch] ?? CAMBER_FALLBACK_EM), 0);
/** Each letter and how far it starts from its place, in em: "sor" one "ted" to the right, "ted" one "sor" to the left. */
const LETTERS = [
  ...[...BACK].map((ch) => ({ ch, from: width(FRONT), back: true })),
  ...[...FRONT].map((ch) => ({ ch, from: -width(BACK), back: false })),
];

/**
 * The hero's "sorted", sorting itself and then cast in steel. It first paints as "tedsor". Then "sor" dims and glides
 * behind "ted" to its place while "ted" glides the other way, and once the word rests SortedMetal passes a light across
 * it. The markup keeps the letters in reading order and only transforms move them, so search and copy get "sorted",
 * nothing around the word shifts, and the word rests sorted when motion is reduced. Chrome names letters set as inline
 * blocks one by one, so the heading that holds this word needs a `label`. A `still` word stands sorted in steel from the
 * start, as the share card's screenshot needs.
 */
export function SortedWord({ still = false }: { still?: boolean }) {
  return (
    <span className="sort-word" data-still={still || undefined}>
      {LETTERS.map(({ ch, from, back }, i) => (
        <span key={i} data-back={back || undefined} style={{ "--from": `${+from.toFixed(3)}em` } as CSSProperties}>
          {ch}
        </span>
      ))}
      <SortedMetal />
    </span>
  );
}
