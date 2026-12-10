"use client";
import { useCallback, useState } from "react";
import { Brand, BRANDS, Person, type BrandId } from "@/components/landing/Brand";
import { useHideEmails } from "@/components/app/Privacy";
import { domainOf, iconDomain } from "@/lib/domains";

const DOMAIN_ALIASES: Record<string, BrandId> = {
  bankofamerica: "bofa", americanexpress: "amex", "1password": "onepassword", atlassian: "jira", instructure: "canvas", "lu": "luma", wellsfargo: "wellsfargo", nytimes: "nytimes", ubereats: "ubereats",
};
/** The brand mark for a sender domain when we have one. */
export function brandForDomain(domain: string): BrandId | null {
  const labels = domain.toLowerCase().split(".").filter((l) => l && !["com", "org", "net", "io", "co", "app", "ai", "dev", "so", "me", "us", "uk", "ca", "edu", "gov", "email", "mail", "news", "info", "em", "e", "notifications", "noreply", "no-reply", "hello", "support", "team", "reply"].includes(l));
  // own keys only: the domain is the sender's to write, and `in` also matches what every object inherits
  // (`constructor.example.com` picked Object as a brand and its render threw; security audit 2026-10)
  for (const l of labels) {
    if (Object.hasOwn(DOMAIN_ALIASES, l)) return DOMAIN_ALIASES[l];
    if (Object.hasOwn(BRANDS, l)) return l as BrandId;
  }
  return null;
}

type Sender = { from: string } | { domain: string; name?: string | null };

/**
 * A sender's picture on a paper plate, the way Gmail shows one: the brand's own mark when Mailroom draws it, else the
 * icon of the sender's site, else a monogram. The icon comes from Mailroom's own route (/api/sender-icon), loads only
 * near the screen, and fades in over the monogram, which holds the plate from the first paint; the plate never changes
 * size. A person at a mail provider keeps their monogram.
 */
export function SenderMark(props: Sender & { size?: number }) {
  const hidden = useHideEmails();
  const size = props.size ?? 18;
  const { domain, name } = "from" in props ? domainOf(props.from) : { domain: props.domain, name: props.name ?? "" };
  const site = iconDomain(domain);
  const brand = site ? brandForDomain(domain) : null;
  const src = site && !brand ? `/api/sender-icon/${site}` : null;
  // Which source has loaded, and whether it held an icon; a transparent pixel means it had none.
  const [loaded, setLoaded] = useState<{ src: string; icon: boolean } | null>(null);
  const settle = useCallback((img: HTMLImageElement | null) => {
    if (!img?.complete || !src) return;
    const icon = img.naturalWidth > 1;
    setLoaded((was) => (was?.src === src && was.icon === icon ? was : { src, icon }));
  }, [src, setLoaded]);
  const shown = loaded?.src === src && loaded.icon;
  const gone = loaded?.src === src && !loaded.icon;

  // One letter, from the name; an address that the switch hides gives its domain's letter instead.
  const from = /@/.test(name) && hidden ? site ?? domain : name || site || domain;
  const letter = (from.match(/[\p{L}\p{N}]/u)?.[0] ?? "?").toUpperCase();

  return (
    <span className="tile tile--sm tile--mark" aria-hidden="true">
      {brand ? <Brand id={brand} size={size} /> : (
        <>
          <span className={`[grid-area:1/1] transition-opacity duration-150 ease-[var(--ease-out)] motion-reduce:transition-none ${shown ? "opacity-0" : ""}`}><Person initials={letter} size={size + 4} /></span>
          {src && !gone ? (
            // A plain <img>: the route already sizes and caches the icon, and next/image cannot say "no icon".
            // eslint-disable-next-line @next/next/no-img-element
            <img src={src} alt="" width={size + 2} height={size + 2} loading="lazy" decoding="async" ref={settle} onLoad={(e) => settle(e.currentTarget)} onError={() => setLoaded({ src, icon: false })}
              className={`[grid-area:1/1] rounded-[3px] transition-opacity duration-150 ease-[var(--ease-out)] motion-reduce:transition-none ${shown ? "" : "opacity-0"}`} />
          ) : null}
        </>
      )}
    </span>
  );
}
