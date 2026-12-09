import { describe, expect, it } from "vitest";
import { bevelTexture } from "@/components/landing/metal";

/** The texture the steel shader reads (src/components/landing/metal.ts): bevel height and blurred coverage. */

const W = 40;
const H = 30;
/** A filled rectangle from (x0, y0) to (x1, y1), top row first, as 2D canvas coverage. */
function rect(x0: number, y0: number, x1: number, y1: number): Uint8Array {
  const c = new Uint8Array(W * H);
  for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) c[y * W + x] = 255;
  return c;
}
const HEIGHT = 0;
const SPREAD = 1;
/** One channel of the packed texture at (x, y), with y counted from the top as the canvas draws it. */
const at = (t: Uint8Array, x: number, y: number, ch: number) => t[((H - 1 - y) * W + x) * 2 + ch];

describe("bevelTexture", () => {
  const coverage = rect(10, 5, 30, 25);
  const tex = bevelTexture(coverage, W, H, 6);

  it("packs two bytes a pixel with the bottom row first, as WebGL reads rows", () => {
    expect(tex.length).toBe(W * H * 2);
    const top = bevelTexture(rect(0, 0, W, 4), W, H, 2);
    expect(top[((H - 1) * W + 20) * 2 + SPREAD]).toBeGreaterThan(0);
    expect(top[(0 * W + 20) * 2 + SPREAD]).toBe(0);
  });

  it("leaves the coverage it was given as drawn", () => {
    expect(coverage[15 * W + 5]).toBe(0);
    expect(coverage[15 * W + 20]).toBe(255);
  });

  it("raises the bevel from nothing at the edge to flat a bevel's width in", () => {
    const row = Array.from({ length: 10 }, (_, i) => at(tex, 10 + i, 15, HEIGHT));
    expect(at(tex, 9, 15, HEIGHT)).toBe(0);
    for (let i = 1; i < row.length; i++) expect(row[i]).toBeGreaterThanOrEqual(row[i - 1]);
    expect(row[0]).toBeLessThan(128);
    expect(at(tex, 20, 15, HEIGHT)).toBe(255);
  });

  it("spreads the blurred coverage past the edge, so the blend covers the browser's own antialiasing", () => {
    expect(at(tex, 9, 15, SPREAD)).toBeGreaterThan(20);
    expect(at(tex, 0, 15, SPREAD)).toBe(0);
  });
});
