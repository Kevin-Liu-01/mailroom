import { CAMBER_FALLBACK_EM, CAMBER_SEMIBOLD } from "./type-metrics";

export type LaneLetter = {
  ch: string;
  /** How far the letter starts from its place, in em of Camber SemiBold: negative when it starts to the left. */
  from: number;
  /** The letter travels right, so it rides the upper lane. A letter that travels left rides the lower lane. */
  up: boolean;
};

/** Where each letter of `s` stands, in em from the start of the word. */
function places(s: string): number[] {
  let x = 0;
  return [...s].map((ch) => {
    const at = x;
    x += CAMBER_SEMIBOLD[ch] ?? CAMBER_FALLBACK_EM;
    return at;
  });
}

/**
 * Plans a word that sorts itself in two lanes from `start`, the same letters in another order. A letter only passes
 * letters in the other lane, so the start must keep each lane's letters in their order in the word. Repeated letters
 * keep their order.
 */
export function lanePlan(word: string, start: string): LaneLetter[] {
  if ([...start].sort().join("") !== [...word].sort().join("")) {
    throw new Error(`"${start}" does not hold the letters of "${word}"`);
  }
  const pool = [...start];
  const from = places(start);
  const home = places(word);
  return [...word].map((ch, i) => {
    const j = pool.indexOf(ch);
    pool[j] = "";
    const offset = from[j] - home[i];
    return { ch, from: offset, up: offset < 0 };
  });
}

/** The hero's "sorted". It first paints as "otsdre", where every letter is out of place. */
export const SORTED = lanePlan("sorted", "otsdre");
