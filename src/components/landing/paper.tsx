import type { ReactNode } from "react";

/*
 * The HTML side of the drawing kit: letters and the marks the post puts on them. They share the SVG kit's paper, ink
 * plates and stamps (see .paper, .plate and .stamp in globals.css), so a figure can mix the two and read as one.
 */

const cancel = "color-mix(in srgb, var(--ink) 55%, transparent)";

/** A postmark: the date in a ring, with the wavy cancel lines that run off to its left. It is inked over the stamp's edge. */
export function Postmark({ date }: { date: string }) {
  const [month, day] = date.toUpperCase().split(" ");
  return (
    <svg width="58" height="44" viewBox="0 0 58 44" aria-hidden="true" className="relative z-[1] shrink-0">
      <g style={{ fill: "none", stroke: cancel }} strokeWidth={1.2} strokeLinecap="round">
        {[13, 22, 31].map((y) => <path key={y} d={`M1 ${y} q3.5 -3 7 0 t7 0 t7 0`} />)}
        <circle cx={38} cy={22} r={16} />
      </g>
      <text x={38} y={19.5} textAnchor="middle" style={{ fill: cancel, fontFamily: "var(--font-mono)", fontWeight: 700, fontSize: 7, letterSpacing: 0.8 }}>{month}</text>
      <text x={38} y={30} textAnchor="middle" style={{ fill: cancel, fontFamily: "var(--font-mono)", fontWeight: 700, fontSize: 10 }}>{day}</text>
    </svg>
  );
}

/**
 * A letter as it lands: who sent it and what it says, with the sender's mark as its stamp and the day it came as its
 * postmark. An unread letter carries a dot before its sender, as Gmail shows it.
 */
export function Letter({ stamp, from, address, subject, snippet, date, unread = false, top, children, className = "" }: {
  stamp: ReactNode; from: string; address?: string; subject: string; snippet?: string; date: string; unread?: boolean;
  /** what sits in the top left corner, such as Jev's score */
  top?: ReactNode; children?: ReactNode; className?: string;
}) {
  return (
    <article className={`paper relative min-w-0 px-4 pb-4 pt-3.5 ${className}`}>
      <div className="flex min-h-[52px] items-start justify-between gap-3">
        <div className="pt-0.5">{top}</div>
        <div className="flex items-center">
          <Postmark date={date} />
          <span className="stamp relative -ml-3.5 size-[46px] shrink-0">{stamp}</span>
        </div>
      </div>
      <div className="mt-2 flex min-w-0 items-center gap-2">
        {unread ? <i className="size-1.5 shrink-0 rounded-full bg-ink" role="img" aria-label="Unread" /> : null}
        <span className={`truncate text-[15px] leading-tight ${unread ? "font-semibold" : "font-medium"}`}>{from}</span>
      </div>
      {address ? <div className="mono mt-0.5 truncate text-[12px] text-muted">{address}</div> : null}
      <p className="m-0 mt-2.5 text-[14.5px] font-medium leading-snug">{subject}</p>
      {snippet ? <p className="m-0 mt-1 text-[13.5px] leading-snug text-muted">{snippet}</p> : null}
      {children}
    </article>
  );
}
