import { requireUserId } from "@/lib/session";
import { iconDomain, SENDER_DOMAIN } from "@/lib/domains";

/**
 * A sender's icon, for its picture (src/components/app/SenderMark.tsx). The browser asks Mailroom for it and never a
 * third party, so no other service learns from the reader's browser who writes to this inbox. Mailroom fetches every
 * icon from one source, Google's favicon service. Google already holds this Gmail mailbox, so no new party learns the
 * senders either. The sender's domain must be a hostname, and only its registrable part goes to the source, as a
 * query parameter, so every request goes to that one host.
 *
 * The server keeps each icon for 30 days in Next's data cache, and the browser keeps it as long. A domain without an
 * icon answers with a transparent pixel, which the picture reads as "keep the monogram". A 404 would put an error in
 * the console for every such sender.
 */
const DAY = 86_400;
const SOURCE = "https://t1.gstatic.com/faviconV2";
const RASTER = new Set(["image/png", "image/x-icon", "image/vnd.microsoft.icon", "image/jpeg", "image/gif", "image/webp"]);
const MAX_BYTES = 64 * 1024;
const PIXEL = Uint8Array.from(atob("R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7"), (c) => c.charCodeAt(0));

function none(maxAge: number) {
  return new Response(PIXEL, { headers: { "Content-Type": "image/gif", "Cache-Control": `private, max-age=${maxAge}` } });
}

export async function GET(_req: Request, ctx: { params: Promise<{ domain: string }> }) {
  if (!(await requireUserId())) return new Response(null, { status: 401 });
  const { domain } = await ctx.params;
  const asked = domain.toLowerCase();
  if (!SENDER_DOMAIN.test(asked)) return new Response(null, { status: 400 });
  const site = iconDomain(asked);
  // A person at a mail provider: the picture is their monogram, not the provider's logo.
  if (!site) return none(30 * DAY);

  const url = new URL(SOURCE);
  url.search = new URLSearchParams({ client: "SOCIAL", type: "FAVICON", fallback_opts: "TYPE,SIZE,URL", url: `https://${site}`, size: "64" }).toString();
  try {
    // Only a 200 is cached on the server; the source answers 404 with a stock globe when a site has no icon.
    const res = await fetch(url, { cache: "force-cache", next: { revalidate: 30 * DAY }, redirect: "error", signal: AbortSignal.timeout(4000) });
    const type = (res.headers.get("content-type") ?? "").split(";")[0].trim().toLowerCase();
    if (res.status !== 200 || !RASTER.has(type)) return none(7 * DAY);
    const body = new Uint8Array(await res.arrayBuffer());
    if (!body.byteLength || body.byteLength > MAX_BYTES) return none(7 * DAY);
    return new Response(body, { headers: { "Content-Type": type, "Cache-Control": `private, max-age=${30 * DAY}, immutable` } });
  } catch {
    // The source was slow or down: the monogram stands in, and the browser asks again in an hour.
    return none(3600);
  }
}
