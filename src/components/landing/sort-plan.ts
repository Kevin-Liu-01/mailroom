import { CAMBER_SEMIBOLD, CAMBER_FALLBACK_EM } from "./type-metrics";

/** One round of a sort: each position listed trades its letter with the next position, all at once. */
export type Round = readonly number[];

export type LetterPlan = {
  ch: string;
  /** The letter's offset from its own place before each round, in em of Camber SemiBold. */
  offsets: number[];
  /** Which way the letter travels in each round: 1 to the right, -1 to the left, 0 when it stays. */
  moves: number[];
};

function swapped(order: number[], round: Round): number[] {
  const next = [...order];
  for (const p of round) [next[p], next[p + 1]] = [next[p + 1], next[p]];
  return next;
}

/** Where each letter starts, in em from the start of the word, when the letters stand in `order`. */
function starts(order: number[], advance: (i: number) => number): number[] {
  const at: number[] = [];
  let run = 0;
  for (const i of order) {
    at[i] = run;
    run += advance(i);
  }
  return at;
}

/**
 * Plans a word that sorts itself. The word starts in the order its rounds undo, so running the rounds in turn spells it.
 * A swap undoes itself, so the start is the word with the rounds applied last to first.
 */
export function sortPlan(word: string, rounds: readonly Round[]): LetterPlan[] {
  const letters = [...word];
  const advance = (i: number) => CAMBER_SEMIBOLD[letters[i]] ?? CAMBER_FALLBACK_EM;
  const orders = [letters.map((_, i) => i)];
  for (const round of [...rounds].reverse()) orders.unshift(swapped(orders[0], round));
  const xs = orders.map((order) => starts(order, advance));
  const home = xs[rounds.length];
  return letters.map((ch, i) => ({
    ch,
    offsets: xs.slice(0, -1).map((at) => at[i] - home[i]),
    moves: rounds.map((_, r) => Math.sign(xs[r + 1][i] - xs[r][i])),
  }));
}
