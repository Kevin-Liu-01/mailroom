/**
 * The metal finish of the hero's "sorted" (SortedWord.tsx). Once the word has sorted itself, one slow pass of light
 * crosses it and leaves it as steel type. A WebGL2 fragment shader draws the steel on a canvas laid over the word, and
 * the canvas blends with the text under it: screen over dark ink, where the steel is dark, and multiply over light ink,
 * where it is bright. The stylesheet picks the blend (--metal-blend), and the shader draws the steel that suits it. The
 * browser's own glyphs keep the word's shape and its text; the shader supplies only the material, lit through a
 * rounded bevel it derives from the same letters drawn in 2D.
 *
 * It does no work once the pass ends, while the word is off screen or while the tab is hidden. Without WebGL2 the word
 * stays ink. With reduced motion, or on a still word (data-still), the steel appears at rest without the pass.
 */

/** How long the light takes to cross the word. */
export const SWEEP_MS = 1500;
/** How far the bevel runs in from the edge of each stroke. */
const BEVEL_EM = 0.026;

const VERTEX = `#version 300 es
void main() {
  vec2 p = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2);
  gl_Position = vec4(p * 2.0 - 1.0, 0.0, 1.0);
}`;

const FRAGMENT = `#version 300 es
precision highp float;
uniform sampler2D uTex;   // r: bevel height, g: ink coverage blurred across the bevel
uniform vec2 uOrigin;     // the word's left end on its baseline, in canvas pixels from the bottom left
uniform float uEm;        // one em in canvas pixels
uniform float uRise;      // how high the bevel rises across its width, in canvas pixels
uniform float uMid;       // the middle of the word, in em from its left end
uniform float uBand;      // where the light stands, in em from the word's left end
uniform float uDark;      // 1 over light ink, where the canvas multiplies
out vec4 outColor;

float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
}
float height(ivec2 p) { return texelFetch(uTex, clamp(p, ivec2(0), textureSize(uTex, 0) - 1), 0).r; }

void main() {
  ivec2 p = ivec2(gl_FragCoord.xy);
  float mask = smoothstep(0.01, 0.12, texelFetch(uTex, p, 0).g);
  if (mask <= 0.0) { outColor = vec4(0.0); return; }
  float hx = height(p + ivec2(1, 0)) - height(p - ivec2(1, 0));
  float hy = height(p + ivec2(0, 1)) - height(p - ivec2(0, 1));
  vec3 n = normalize(vec3(-0.5 * uRise * hx, -0.5 * uRise * hy, 1.0));
  vec2 q = (gl_FragCoord.xy - uOrigin) / uEm;

  // The eye stands in front of the word's middle, near enough that the flat faces see a little of the room.
  vec3 v = normalize(vec3((uMid - q.x) * 0.06, (0.36 - q.y) * 0.3, 1.0));
  vec3 r = reflect(-v, n);
  // Where a reflection lands along the room's strip lights, in em: faces turned left or right see them early or late.
  float u = q.x + 0.16 * q.y + 0.5 * r.x;
  // The room: dark walls, a softbox overhead that the upper bevels see, two soft strip lights the faces see.
  float sky = smoothstep(0.15, 0.95, r.y);
  float floor_ = smoothstep(0.1, -0.8, r.y);
  float strips = 0.5 * exp(-pow((u - 0.55) / 0.42, 2.0)) + 0.32 * exp(-pow((u - 2.45) / 0.5, 2.0));
  float pass = exp(-pow((u - uBand) / 0.26, 2.0));
  // Brushed grain: fine streaks that run along the word. A highlight shows them most.
  float grain = noise(gl_FragCoord.xy * vec2(0.004, 0.9)) * 0.65 + noise(gl_FragCoord.xy * vec2(0.02, 2.1)) * 0.35 - 0.5;
  float sheen = (strips + 1.1 * pass) * (1.0 + 0.6 * grain);
  float lum = 0.1 + 0.035 * grain + 0.95 * sky - 0.1 * floor_ + sheen;
  float reveal = smoothstep(uBand + 0.1, uBand - 0.35, q.x + 0.16 * q.y);
  float c = uDark > 0.5 ? clamp(0.6 + 0.45 * lum, 0.0, 1.0) : clamp(0.02 + 0.85 * pow(max(lum - 0.2 * strips, 0.0), 1.45), 0.0, 1.0);
  float a = mask * reveal;
  outColor = vec4(vec3(c) * a, a);
}`;

/** Three box blurs in a row, close to a Gaussian of `sigma` pixels. Cells past the edge count as empty. */
function blur(src: Float32Array, w: number, h: number, sigma: number): Float32Array {
  const r = Math.max(1, Math.round((Math.sqrt(1 + 4 * sigma * sigma) - 1) / 2));
  let a: Float32Array = Float32Array.from(src);
  let b: Float32Array = new Float32Array(src.length);
  const pass = (from: Float32Array, to: Float32Array, n: number, lines: number, step: number, stride: number) => {
    const span = 2 * r + 1;
    for (let l = 0; l < lines; l++) {
      const o = l * stride;
      let sum = 0;
      for (let k = 0; k < r; k++) if (k < n) sum += from[o + k * step];
      for (let i = 0; i < n; i++) {
        if (i + r < n) sum += from[o + (i + r) * step];
        if (i - r - 1 >= 0) sum -= from[o + (i - r - 1) * step];
        to[o + i * step] = sum / span;
      }
    }
  };
  for (let k = 0; k < 3; k++) {
    pass(a, b, w, h, 1, w);
    [a, b] = [b, a];
    pass(a, b, h, w, w, 1);
    [a, b] = [b, a];
  }
  return a;
}

/**
 * Packs the texture the shader reads from 2D coverage (0 to 255, top row first): the bevel's height and the coverage
 * blurred across the bevel, as two bytes a pixel with the bottom row first. The height rises from 0 at the edge of a
 * stroke to 1 a bevel's width in, steep at the edge and flat on top, like the rounded shoulder of cast type.
 */
export function bevelTexture(coverage: ArrayLike<number>, w: number, h: number, bevel: number): Uint8Array {
  const a = new Float32Array(w * h);
  for (let i = 0; i < a.length; i++) a[i] = coverage[i] / 255;
  const b = blur(a, w, h, Math.max(0.5, bevel / 2));
  const out = new Uint8Array(w * h * 2);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = y * w + x;
      const o = ((h - 1 - y) * w + x) * 2;
      const t = Math.min(1, Math.max(0, 2 * b[i] - 1));
      out[o] = Math.round((1 - (1 - t) * (1 - t)) * 255);
      out[o + 1] = Math.round(Math.min(1, b[i]) * 255);
    }
  }
  return out;
}

function program(gl: WebGL2RenderingContext): WebGLProgram | null {
  const p = gl.createProgram();
  for (const [type, source] of [[gl.VERTEX_SHADER, VERTEX], [gl.FRAGMENT_SHADER, FRAGMENT]] as const) {
    const s = gl.createShader(type);
    if (!s) return null;
    gl.shaderSource(s, source);
    gl.compileShader(s);
    gl.attachShader(p, s);
  }
  gl.linkProgram(p);
  return gl.getProgramParameter(p, gl.LINK_STATUS) ? p : null;
}

type Geometry = { origin: [number, number]; em: number; rise: number; width: number };

/**
 * Draws the word's letters in 2D at the canvas's resolution, where they stand at rest, and uploads the bevel texture.
 * A zero-sized inline block appended to the word for one measurement marks its baseline.
 */
function rasterize(gl: WebGL2RenderingContext, word: HTMLElement, canvas: HTMLCanvasElement): Geometry | null {
  const letters = [...word.children].filter((el): el is HTMLSpanElement => el instanceof HTMLSpanElement);
  const box = canvas.getBoundingClientRect();
  if (!letters.length || !box.width || !box.height) return null;
  const scale = Math.min(window.devicePixelRatio || 1, 2);
  const w = Math.max(1, Math.round(box.width * scale));
  const h = Math.max(1, Math.round(box.height * scale));
  const sx = w / box.width;
  const sy = h / box.height;
  const marker = document.createElement("i");
  marker.style.cssText = "display:inline-block;width:0;height:0";
  word.append(marker);
  const baseline = marker.getBoundingClientRect().bottom;
  marker.remove();
  const style = getComputedStyle(letters[0]);
  const em = parseFloat(style.fontSize);
  const ctx = document.createElement("canvas").getContext("2d", { willReadFrequently: true });
  if (!ctx) return null;
  ctx.canvas.width = w;
  ctx.canvas.height = h;
  ctx.font = `${style.fontStyle} ${style.fontWeight} ${em * sy}px ${style.fontFamily}`;
  ctx.fillStyle = "#fff";
  const lefts = letters.map((el) => el.getBoundingClientRect().left);
  letters.forEach((el, i) => ctx.fillText(el.textContent ?? "", (lefts[i] - box.left) * sx, (baseline - box.top) * sy));
  const rgba = ctx.getImageData(0, 0, w, h).data;
  const coverage = new Uint8Array(w * h);
  for (let i = 0; i < coverage.length; i++) coverage[i] = rgba[i * 4 + 3];
  const bevel = BEVEL_EM * em * sy;
  canvas.width = w;
  canvas.height = h;
  gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RG8, w, h, 0, gl.RG, gl.UNSIGNED_BYTE, bevelTexture(coverage, w, h, bevel));
  const right = letters[letters.length - 1].getBoundingClientRect().right;
  return { origin: [(lefts[0] - box.left) * sx, h - (baseline - box.top) * sy], em: em * sy, rise: bevel, width: (right - lefts[0]) / em };
}

/**
 * Casts the word in steel: waits for it to sort and for its face to load, then runs the pass once while the word is in
 * view and the tab is showing. Returns a function that stops everything and frees the context.
 */
export function castMetal(word: HTMLElement, canvas: HTMLCanvasElement): () => void {
  const gl = canvas.getContext("webgl2", { premultipliedAlpha: true, antialias: false, depth: false, stencil: false, powerPreference: "low-power" });
  const prog = gl && program(gl);
  if (!gl || !prog) {
    gl?.getExtension("WEBGL_lose_context")?.loseContext();
    return () => {};
  }
  gl.useProgram(prog);
  const texture = gl.createTexture();
  gl.activeTexture(gl.TEXTURE0);
  gl.bindTexture(gl.TEXTURE_2D, texture);
  for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.NEAREST], [gl.TEXTURE_MAG_FILTER, gl.NEAREST], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
  const at = (name: string) => gl.getUniformLocation(prog, name);
  const u = { tex: at("uTex"), origin: at("uOrigin"), em: at("uEm"), rise: at("uRise"), mid: at("uMid"), band: at("uBand"), dark: at("uDark") };
  gl.uniform1i(u.tex, 0);

  let geometry: Geometry | null = null;
  let dark = false;
  const readBlend = () => { dark = getComputedStyle(canvas).mixBlendMode === "multiply"; };
  let state: "sorting" | "waiting" | "passing" | "done" = "sorting";
  let band = -1;
  let frame = 0;
  let start = -1;
  let inView = false;
  let stopped = false;

  const draw = () => {
    if (!geometry) return;
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.uniform2f(u.origin, geometry.origin[0], geometry.origin[1]);
    gl.uniform1f(u.em, geometry.em);
    gl.uniform1f(u.rise, geometry.rise);
    gl.uniform1f(u.mid, geometry.width / 2);
    gl.uniform1f(u.band, band);
    gl.uniform1f(u.dark, dark ? 1 : 0);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    if (canvas.dataset.cast === undefined) canvas.dataset.cast = "";
  };
  // At rest the steel redraws only when the theme or the word's size changes.
  const rest = () => {
    cancelAnimationFrame(frame);
    state = "done";
    io.disconnect();
    document.removeEventListener("visibilitychange", go);
    band = geometry ? geometry.width + 2 : 99;
    draw();
  };
  const tick = (now: number) => {
    if (!geometry) return;
    if (start < 0) start = now;
    const k = Math.min(1, (now - start) / SWEEP_MS);
    // One slow pass that eases in and out, from just before the first letter to just past the last.
    const eased = 0.5 - 0.5 * Math.cos(Math.PI * k);
    band = -0.5 + eased * (geometry.width + 1.1);
    draw();
    if (k < 1) frame = requestAnimationFrame(tick);
    else rest();
  };
  const go = () => {
    if (state === "waiting" && inView && !document.hidden) {
      state = "passing";
      frame = requestAnimationFrame(tick);
    } else if (state === "passing" && (!inView || document.hidden)) rest();
  };
  const io = new IntersectionObserver(([entry]) => {
    inView = entry.isIntersecting;
    go();
  });
  let size = "";
  const ro = new ResizeObserver(([entry]) => {
    const next = `${entry.contentRect.width}x${entry.contentRect.height}`;
    if (next === size || stopped) return;
    size = next;
    geometry = rasterize(gl, word, canvas);
    draw();
  });
  const onTheme = () => {
    readBlend();
    if (state !== "passing") draw();
  };
  const onLost = () => stop();
  io.observe(word);
  document.addEventListener("visibilitychange", go);
  window.addEventListener("mailroom-theme", onTheme);
  canvas.addEventListener("webglcontextlost", onLost);

  const letters = word.getAnimations({ subtree: true });
  const sample = word.querySelector("span");
  const face = sample ? (({ fontStyle, fontWeight, fontSize, fontFamily }) => `${fontStyle} ${fontWeight} ${fontSize} ${fontFamily}`)(getComputedStyle(sample)) : "";
  Promise.all(letters.map((a) => a.finished))
    .catch(() => undefined)
    .then(() => document.fonts.load(face))
    .then(() => {
      if (stopped) return;
      readBlend();
      geometry = rasterize(gl, word, canvas);
      const r = word.getBoundingClientRect();
      size = `${r.width}x${r.height}`;
      ro.observe(word);
      if (word.hasAttribute("data-still") || matchMedia("(prefers-reduced-motion: reduce)").matches) return rest();
      state = "waiting";
      go();
    });

  function stop() {
    if (stopped) return;
    stopped = true;
    cancelAnimationFrame(frame);
    io.disconnect();
    ro.disconnect();
    document.removeEventListener("visibilitychange", go);
    window.removeEventListener("mailroom-theme", onTheme);
    canvas.removeEventListener("webglcontextlost", onLost);
  }
  return () => {
    stop();
    gl.getExtension("WEBGL_lose_context")?.loseContext();
  };
}
