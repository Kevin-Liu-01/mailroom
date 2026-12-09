import type { Metadata } from "next";
import { BrandMark } from "@/components/BrandMark";
import { GmailMark } from "@/components/GmailMark";
import { HeroScene } from "@/components/landing/HeroScene";
import { SortedWord } from "@/components/landing/SortedWord";

export const metadata: Metadata = { title: "Mailroom · OG", robots: { index: false, follow: false } };

/**
 * The OpenGraph card, laid out at exactly 1200×630 and painted dark with the theme's own tokens inline, so a
 * screenshot of this box is the share image. `public/og.png` is captured from here; see docs/og.md.
 */
export default function OgPage() {
  return (
    <div className="my-16 flex justify-center overflow-x-auto">
      <div
        id="og"
        className="relative shrink-0 overflow-hidden"
        style={{ width: 1200, minWidth: 1200, height: 630, background: "var(--page)", color: "var(--ink)", outline: "4px solid #ff00ff", outlineOffset: 0, ...DARK }}
      >
        <div className="dither" aria-hidden="true" />
        {/* left: the name, a two-line headline, one sentence of lede, the address */}
        <div className="absolute flex items-center gap-3" style={{ left: 72, top: 58 }}>
          <BrandMark size={34} />
          <span className="font-mono text-[22px] font-bold">mailroom</span>
        </div>
        <h1 aria-label="Your Gmail, now sorted." className="absolute m-0 font-semibold" style={{ left: 66, top: 197, fontSize: 84, lineHeight: 0.98, letterSpacing: "0.005em", whiteSpace: "nowrap" }}>
          Your <GmailMark className="mr-[.14em] inline-block h-[.84em] w-[.84em] align-[-.08em]" /><span className="gmail-word">Gmail</span>,
          <br />
          now <SortedWord still />.
        </h1>
        <p className="absolute m-0 text-muted" style={{ left: 72, top: 400, width: 470, fontSize: 23, lineHeight: 1.3 }}>
          Rules sort most mail for free, and Jev judges the rest for cents.
        </p>
        <div className="absolute font-mono text-[17px] text-muted" style={{ left: 72, bottom: 42 }}>mailroom.kevinliu.studio</div>
        {/* right: the machine */}
        <div className="absolute" style={{ left: 612, top: 172, width: 556 }}>
          <HeroScene />
        </div>
      </div>
    </div>
  );
}

// The dark theme's tokens from globals.css, set inline so the card is dark on either page theme.
const DARK = {
  "--page": "#000000",
  "--ink": "#f4f4f4",
  "--muted": "#9a9a9a",
  "--line": "#232323",
  "--edge": "#393939",
  "--surface": "#111111",
  "--panel": "#000000",
  "--soft": "color-mix(in srgb, #f4f4f4 7%, transparent)",
  "--action-hover": "#d6d6d6",
  "--brand-lift": "82%",
  "--brand-sink": "0%",
  "--metal-blend": "multiply",
  "--c-red": "#f87171",
} as React.CSSProperties;
