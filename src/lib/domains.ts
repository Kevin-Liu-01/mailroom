/**
 * Sender domains: what counts as one, and whose icon stands for a sender. Pure, so the browser, the server and the
 * icon route all judge a domain the same way.
 */

/** A sender domain as Gmail search reads it: a hostname, nothing a query could take as syntax. */
export const SENDER_DOMAIN = /^[a-z0-9](?:[a-z0-9-]*[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]*[a-z0-9])?)+$/;

/**
 * The sender's domain and display name from a From header, which anyone can write. The address is the LAST <…> (a
 * display name may carry one of its own), and only a hostname counts as a domain ("" otherwise): sender decisions put
 * it straight into Gmail searches (security audit 2026-10, docs/security/2026-10-audit.md).
 */
export function domainOf(from: string): { domain: string; name: string } {
  const last = [...from.matchAll(/<([^<>]*)>/g)].at(-1);
  const email = last?.[1] ?? from.trim();
  const host = email.split("@")[1]?.toLowerCase().trim() ?? email.toLowerCase();
  const domain = SENDER_DOMAIN.test(host) ? host : "";
  const name = (last ? from.slice(0, last.index) : from).replace(/["']/g, "").trim();
  return { domain, name };
}

/** A top-level domain: letters, or an internationalized one in punycode. Never digits, so an IP address is no domain. */
const TLD = /^(?:[a-z]{2,63}|xn--[a-z0-9-]{1,59})$/;

/** Second-level names that countries register under, as in co.uk or com.au: the registrable domain is one label longer. */
const COUNTRY_SECOND_LEVEL = new Set(["ac", "co", "com", "edu", "go", "gob", "gov", "ltd", "mil", "ne", "net", "nic", "or", "org", "plc"]);

/** Mail providers whose senders are people. Their picture is a monogram, never the provider's logo. */
const PEOPLE_MAIL = new Set([
  "gmail.com", "googlemail.com", "icloud.com", "me.com", "mac.com", "proton.me", "protonmail.com", "pm.me", "fastmail.com",
  "hey.com", "zoho.com", "mail.com", "tutanota.com", "tuta.io", "qq.com", "163.com", "126.com", "naver.com", "web.de",
  "mail.ru", "comcast.net", "verizon.net", "att.net", "sbcglobal.net",
]);
/** Providers that register the same name in many countries, as yahoo.co.uk or gmx.de. */
const PEOPLE_MAIL_NAMES = new Set(["aol", "gmx", "hotmail", "live", "msn", "outlook", "yahoo", "yandex", "ymail"]);

/**
 * The registrable domain whose icon stands for a sender ("em.target.com" gives "target.com"), or null when there is
 * no icon to fetch: the sender is a person at a mail provider, or the domain is no hostname. Every icon request names
 * a domain this returned, so the icon route serves only these.
 */
export function iconDomain(domain: string): string | null {
  const host = domain.trim().toLowerCase();
  if (host.length > 253 || !SENDER_DOMAIN.test(host)) return null;
  const labels = host.split(".");
  if (labels.some((l) => l.length > 63) || !TLD.test(labels[labels.length - 1])) return null;
  const countrySecondLevel = labels.length > 2 && labels[labels.length - 1].length === 2 && COUNTRY_SECOND_LEVEL.has(labels[labels.length - 2]);
  const site = labels.slice(countrySecondLevel ? -3 : -2).join(".");
  return PEOPLE_MAIL.has(site) || PEOPLE_MAIL_NAMES.has(site.split(".")[0]) ? null : site;
}
