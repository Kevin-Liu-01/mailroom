import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { iconDomain } from "@/lib/domains";
import { categoryName } from "@/lib/policy/schema";

const session = vi.hoisted(() => ({ userId: "u1" as string | null }));
vi.mock("@/lib/session", () => ({ requireUserId: async () => session.userId }));
const { GET } = await import("@/app/api/sender-icon/[domain]/route");

const PNG = Uint8Array.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
const ask = (domain: string) => GET(new Request(`http://localhost/api/sender-icon/${domain}`), { params: Promise.resolve({ domain }) });
let source: ReturnType<typeof vi.fn>;

describe("the domain a sender's icon stands for", () => {
  it("is the registrable domain of the sender's host", () => {
    expect(iconDomain("em.target.com")).toBe("target.com");
    expect(iconDomain("official.pandora.net")).toBe("pandora.net");
    expect(iconDomain("GitHub.com")).toBe("github.com");
    expect(iconDomain("mail.example.co.uk")).toBe("example.co.uk");
    expect(iconDomain("news.shop.com.au")).toBe("shop.com.au");
  });

  it("is none for a person at a mail provider, who keeps a monogram", () => {
    for (const d of ["gmail.com", "googlemail.com", "icloud.com", "me.com", "proton.me", "outlook.com", "hotmail.fr", "yahoo.co.uk"]) expect(iconDomain(d), d).toBeNull();
  });

  it("is none for anything but a hostname", () => {
    const bad = ["", "localhost", "127.0.0.1", "10.0.0.1", "[::1]", "a..b.com", "-x.com", "x-.com", "evil.com/x", "evil.com?x", "evil.com#x", "user@evil.com", "evil.com:8080", "evil .com", "xn--.com", `${"a".repeat(64)}.com`];
    for (const d of bad) expect(iconDomain(d), d).toBeNull();
  });
});

describe("the sender icon route", () => {
  beforeEach(() => {
    session.userId = "u1";
    source = vi.fn(async () => new Response(PNG, { status: 200, headers: { "content-type": "image/png" } }));
    vi.stubGlobal("fetch", source);
  });
  afterEach(() => vi.unstubAllGlobals());

  it("asks only Google's favicon service, and only for the registrable domain", async () => {
    const res = await ask("em.target.com");
    expect(res.status).toBe(200);
    expect(res.headers.get("content-type")).toBe("image/png");
    expect(res.headers.get("cache-control")).toContain("private");
    expect(source).toHaveBeenCalledTimes(1);
    const url = new URL(String(source.mock.calls[0][0]));
    expect(url.origin + url.pathname).toBe("https://t1.gstatic.com/faviconV2");
    expect(url.searchParams.get("url")).toBe("https://target.com");
    expect(source.mock.calls[0][1]).toMatchObject({ redirect: "error", cache: "force-cache" });
  });

  it("refuses a visitor who is not signed in, and anything but a hostname, without asking the source", async () => {
    session.userId = null;
    expect((await ask("target.com")).status).toBe(401);
    session.userId = "u1";
    for (const d of ["evil.com%2F..%2Fx", "evil.com/x", "x", "evil.com:80", "user@evil.com"]) expect((await ask(d)).status, d).toBe(400);
    expect(source).not.toHaveBeenCalled();
  });

  it("answers a person at a mail provider, or an IP address, with the no-icon pixel, without asking the source", async () => {
    for (const d of ["gmail.com", "127.0.0.1", "169.254.169.254"]) expect((await ask(d)).headers.get("content-type"), d).toBe("image/gif");
    expect(source).not.toHaveBeenCalled();
  });

  it("answers the no-icon pixel when the source has no icon, sends something other than a raster, or fails", async () => {
    source.mockResolvedValueOnce(new Response(PNG, { status: 404, headers: { "content-type": "image/png" } }));
    expect((await ask("no-icon.example.com")).headers.get("content-type")).toBe("image/gif");
    source.mockResolvedValueOnce(new Response("<svg onload=alert(1)>", { status: 200, headers: { "content-type": "image/svg+xml" } }));
    expect((await ask("svg.example.com")).headers.get("content-type")).toBe("image/gif");
    source.mockRejectedValueOnce(new Error("timeout"));
    const failed = await ask("slow.example.com");
    expect(failed.headers.get("content-type")).toBe("image/gif");
    expect(failed.headers.get("cache-control")).toBe("private, max-age=3600");
  });
});

describe("category names", () => {
  it("reads every category as its label and never as a raw id", () => {
    expect(categoryName("marketing")).toBe("Marketing & Deals");
    expect(categoryName("newsletters")).toBe("Newsletters");
    expect(categoryName("other")).toBe("Other");
    expect(categoryName("constructor")).toBe("Other");
    expect(categoryName("no-such-category")).toBe("Other");
  });
});
