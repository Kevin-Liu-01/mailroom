"use client";
import { useEffect, useRef } from "react";

/** The canvas that casts the hero's "sorted" in steel once the word has sorted itself. The shader loads after paint. */
export function SortedMetal() {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = ref.current;
    const word = canvas?.parentElement;
    if (!canvas || !word) return;
    let stop: (() => void) | undefined;
    let live = true;
    import("./metal").then(({ castMetal }) => { if (live) stop = castMetal(word, canvas); }, () => undefined);
    return () => {
      live = false;
      stop?.();
    };
  }, []);
  return <canvas ref={ref} className="sort-metal" aria-hidden="true" />;
}
