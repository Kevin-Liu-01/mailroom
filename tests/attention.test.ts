import { describe, expect, it } from "vitest";
import type { Judgment } from "@/db/schema";
import { decide } from "@/lib/engine/decide";
import { applySync, toWanted } from "@/lib/engine/filters";
import type { GmailClient, GmailFilter, GmailFilterCriteria } from "@/lib/gmail/client";
import { ATTENTION_PATTERNS, attentionGuard, attentionMatch, attentionQuery, SIGN_IN_SUBJECT } from "@/lib/policy/attention";
import { buildFilters, buildRules, criteriaSummary, FILTER_CRITERIA_BUDGET } from "@/lib/policy/rules";
import { compileRoutes, routeClaims } from "@/lib/policy/routes";
import { ACTION_LABEL, AI_LABEL, defaultPolicy, normalizePolicy, parsePolicy, type PolicyConfig } from "@/lib/policy/schema";

const policy = defaultPolicy();
const match = (from: string, subject: string, cc?: string, p: PolicyConfig = policy) => attentionMatch(p, { from, subject, cc })?.id ?? null;

describe("mail that needs you", () => {
  it("catches invitations to a repository, an organization or a workspace", () => {
    expect(match("octocat <noreply@github.com>", "octocat invited you to octo-org/hello-world")).toBe("invitations");
    expect(match("GitHub <noreply@github.com>", "[GitHub] @octo-org has invited you to join the @octo-org organization")).toBe("invitations");
    expect(match("Slack <feedback@slack.com>", "Ana has invited you to work with them in Slack")).toBe("invitations");
    expect(match("Replit <notifications@replit.com>", "You've been invited to join a team")).toBe("invitations");
  });

  it("leaves a social network's follow and connect invitations alone", () => {
    expect(match("LinkedIn <invitations@linkedin.com>", "Ana Lee invited you to follow Acme Robotics")).toBeNull();
    expect(match("LinkedIn <invitations@linkedin.com>", "Ana Lee invited you to connect")).toBeNull();
  });

  it("catches people on GitHub by the reason GitHub puts in Cc, and leaves bots and CI filed", () => {
    const person = "Ana Lee <notifications@github.com>";
    expect(match(person, "Re: [acme/fonts] Add Example Sans (Issue #12)", "Mention <mention@noreply.github.com>")).toBe("github-people");
    expect(match(person, "Re: [acme/app] fix: trim the clip (PR #7)", "Author <author@noreply.github.com>")).toBe("github-people");
    expect(match(person, "[acme/app] Add search (PR #8)", "review_requested@noreply.github.com")).toBe("github-people");
    expect(match("vercel[bot] <notifications@github.com>", "Re: [acme/app] fix: trim the clip (PR #7)", "author@noreply.github.com")).toBeNull();
    expect(match("dependabot[bot] <notifications@github.com>", "[acme/app] Bump next (PR #9)", "author@noreply.github.com")).toBeNull();
    expect(match(person, "[acme/app] Run failed: CI - main", "ci_activity@noreply.github.com")).toBeNull();
    expect(match(person, "Re: [acme/app] A watched issue (Issue #3)", "subscribed@noreply.github.com")).toBeNull();
    // GitHub's reasons only count on GitHub's own mail
    expect(match("Someone <someone@example.com>", "hello", "author@noreply.github.com")).toBeNull();
  });

  it("catches deadlines on accounts and services", () => {
    for (const subject of [
      "Your Supabase Project Demo is going to be paused.", "Your Supabase Project Demo has been paused.", "Blocked deployment to acme-app",
      'crates.io: Your API token "deploy" is about to expire', "Action needed: keep your personal projects", "[Action Advised] Manage your unused OAuth clients",
      "Action required: Integration Slack requested new permissions for your installation", 'Final notice: new tables in "public" need grants',
      "Your account will be suspended on May 1", "Your free trial has expired",
    ]) expect(match("Service <noreply@example.com>", subject), subject).toBe("account-deadlines");
  });

  it("catches billing problems", () => {
    for (const subject of [
      "Your payment was declined", "Payment failed for invoice 1042", "Your account is past due", "Your Supabase Project Demo is running out of Disk IO Budget",
      "example.com | Auto Renewal Failed - you have no billing information", "Search API usage limit reached",
    ]) expect(match("Billing <billing@example.com>", subject), subject).toBe("billing-problems");
  });

  it("leaves routine notices filed", () => {
    for (const subject of [
      "Run failed: Fresh clone - main", "2 deployments failed for pr-assets", "Supa Update November 2026", "Time is running out to keep 3.60% APY",
      "Your order has shipped", "New sign-in detected on your account", "Declined: Weekly sync", "Ana Lee wants to connect",
    ]) expect(match("Service <noreply@example.com>", subject), subject).toBeNull();
  });
});

describe("your own patterns", () => {
  it("add your senders and subject words, and built-ins turn off by id", () => {
    const p = parsePolicy({ version: 1, attention: { builtinsOff: ["mentions"], senders: ["landlord.example"], subjects: ["lease renewal", "W-2"] } });
    expect(match("Office <office@landlord.example>", "Hello", undefined, p)).toBe("your-senders");
    expect(match("HR <hr@example.com>", "Your W-2 is ready", undefined, p)).toBe("your-subjects");
    expect(match("Slack <x@slack.com>", "Ana mentioned you in #general", undefined, p)).toBeNull();
    expect(match("Slack <x@slack.com>", "Ana mentioned you in #general")).toBe("mentions");
    expect(attentionQuery(p)).toContain("from:(landlord.example)");
    expect(attentionQuery(p)).toContain('subject:("lease renewal" OR "W-2")');
  });

  it("never become query syntax", () => {
    const p = defaultPolicy();
    p.attention.senders = ["x) OR (from:bank.example", "ok.example"];
    p.attention.subjects = ['a") OR label:x OR ("b'];
    const q = attentionQuery(p);
    expect(q).toContain("from:(ok.example)");
    expect(q).not.toContain("bank.example");
    // the subject words stay one quoted phrase, which Gmail reads as text
    expect(q).toContain('subject:("a OR label:x OR b")');
  });

  it("stay short enough for every filter that skips the inbox, and default to none", () => {
    const many = Array.from({ length: 30 }, (_, i) => `a long subject phrase ${i}`);
    expect(() => parsePolicy({ version: 1, attention: { subjects: many } })).toThrow(/500 characters/);
    expect(normalizePolicy({ version: 1, categories: { skipInbox: ["dev"] } }).attention).toEqual({ builtinsOff: [], senders: [], subjects: [] });
  });
});

describe("filters for mail that needs you", () => {
  const specs = buildFilters(policy);
  const spec = (id: string) => {
    const s = specs.find((x) => x.id === id);
    if (!s) throw new Error(`no filter ${id}`);
    return s;
  };

  it("file everything a skip-inbox route claims, and take all but what needs you out of the inbox", () => {
    const label = spec("dev-github");
    const out = spec("dev-github:out");
    expect(out.criteria.from).toBe(label.criteria.from);
    expect(out.criteria.negatedQuery?.startsWith(`${label.criteria.negatedQuery} OR `)).toBe(true);
    expect(out.criteria.negatedQuery).toContain("to:(review_requested@noreply.github.com OR mention@noreply.github.com");
    expect(out.criteria.negatedQuery).toContain('"invited you to"');
    expect(out.criteria.negatedQuery).toContain(`subject:(${SIGN_IN_SUBJECT})`);
  });

  it("name GitHub's reasons only in filters for GitHub's mail", () => {
    expect(spec("dev-other:out").criteria.negatedQuery).not.toContain("noreply.github.com");
    expect(spec("receipts:out").criteria.negatedQuery).toContain('"was declined"');
  });

  it("flag mail that needs you and move it to Primary, never from Promotions", () => {
    const flag = spec("attention");
    expect(flag.criteria).toEqual({ query: `(${attentionQuery(policy)}) -category:promotions` });
    expect(flag.action).toEqual({ addLabelNames: [ACTION_LABEL, "CATEGORY_PERSONAL"], removeLabelIds: [] });
    const wanted = toWanted(flag, { [ACTION_LABEL]: "Label_9" });
    expect(wanted.criteria).toEqual({ query: flag.criteria.query });
    expect(wanted.action.addLabelIds).toEqual(["Label_9", "CATEGORY_PERSONAL"]);
  });

  it("drop the flag when every pattern is off, and still keep codes and sign-in alerts", () => {
    const off = buildFilters(parsePolicy({ version: 1, attention: { builtinsOff: ATTENTION_PATTERNS.map((p) => p.id) } }));
    expect(off.some((f) => f.id === "attention")).toBe(false);
    expect(off.find((f) => f.id === "dev-github:out")?.criteria.negatedQuery).toContain(`subject:(${SIGN_IN_SUBJECT})`);
  });

  it("keep the people you named in the inbox wherever a route could file their mail", () => {
    const out = buildFilters(parsePolicy({ version: 1, senders: { protected: ["ana@linear.app", "landlord.example"] } })).find((f) => f.id === "dev-other:out")!;
    expect(out.criteria.negatedQuery).toContain("from:(ana@linear.app)");
    expect(out.criteria.negatedQuery).not.toContain("landlord.example");
  });

  it("split a long route's senders over filters that each stay within Gmail's limits", () => {
    const senders = Array.from({ length: 90 }, (_, i) => `tool${i}.example`);
    const all = buildFilters(parsePolicy({ version: 1, filing: { routes: [{ category: "dev", from: senders.join(" OR ") }] } }));
    const outs = all.filter((f) => f.origin === "custom" && f.id.includes(":out"));
    expect(outs.length).toBeGreaterThan(1);
    for (const f of outs) expect(Object.values(f.criteria).join("").length, f.id).toBeLessThanOrEqual(FILTER_CRITERIA_BUDGET);
    expect(outs.flatMap((f) => f.criteria.from!.split(" OR ")).sort()).toEqual([...senders].sort());
    expect(new Set(all.map((f) => f.id)).size).toBe(all.length);
  });

  it("leave routes that keep their mail in the inbox as one filter", () => {
    expect(specs.some((f) => f.id === "finance:out" || f.id === "social:out")).toBe(false);
    expect(spec("social").action.removeLabelIds).toEqual(["IMPORTANT"]);
  });
});

describe("rules leave mail that needs you alone", () => {
  const p = parsePolicy({ version: 1, aging: { trashMarketingAfterDays: 365 }, senders: { trashAfterDays: { "deals.example.com": 30 } } });
  const rules = buildRules(p);

  it("no rule archives, marks read or trashes flagged mail or mail a pattern marks", () => {
    const touching = rules.filter((r) => r.kind !== "importance");
    expect(touching.map((r) => r.kind).sort()).toEqual(expect.arrayContaining(["archive", "read", "trash"]));
    for (const r of touching) expect(r.query.endsWith(attentionGuard(p)), r.id).toBe(true);
    expect(attentionGuard(p)).toBe(` -label:"${ACTION_LABEL}" -(${attentionQuery(p)})`);
  });

  it("the straggler rule leaves what Jev sorted and kept in the inbox", () => {
    expect(rules.find((r) => r.id === "archive-stragglers:Dev Notifications")?.query).toContain(`-label:"${AI_LABEL}"`);
  });
});

describe("Jev's decision", () => {
  const labels = { "Dev Notifications": "L_dev", [AI_LABEL]: "L_ai", [ACTION_LABEL]: "L_action" };
  const judgment = (over: Partial<Judgment>): Judgment => ({ category: "dev", categoryConfidence: 0.9, probabilities: {}, automated: 0.95, needsAction: 0.1, timeSensitive: 0.1, ...over });

  it("flags mail that needs you instead of archiving it, however automated it looks", () => {
    expect(decide(judgment({ needsAction: 0.9 }), policy, labels)).toEqual({ add: ["L_dev", "L_ai", "L_action"], remove: [], actions: ["label:Dev Notifications", "flag:action"] });
  });

  it("archives automated mail that needs nothing, and a thread you already answered", () => {
    expect(decide(judgment({}), policy, labels)).toEqual({ add: ["L_dev", "L_ai"], remove: ["INBOX"], actions: ["label:Dev Notifications", "archive"] });
    expect(decide(judgment({ needsAction: 0.9, repliedAfter: true }), policy, labels).actions).toEqual(["label:Dev Notifications", "archive"]);
  });
});

describe("syncing the flag filter", () => {
  const wanted = buildFilters(policy).map((s) => toWanted(s, { [ACTION_LABEL]: "Label_9", "Dev Notifications": "Label_1" }));
  const stale: GmailFilter = { id: "old", criteria: { from: "notifications@github.com" }, action: { addLabelIds: ["Label_1"], removeLabelIds: ["INBOX"] } };
  const gmailRefusing = (refuse: (c: GmailFilterCriteria) => boolean) => {
    const deleted: string[] = [];
    let n = 0;
    const gmail = {
      createFilter: async (criteria: GmailFilterCriteria, action: GmailFilter["action"]) => {
        if (refuse(criteria)) throw new Error('400 {"message": "Invalid label"}');
        return { id: `new${++n}`, criteria, action };
      },
      deleteFilter: async (id: string) => { deleted.push(id); },
      listFilters: async () => [],
    } as unknown as GmailClient;
    return { gmail, deleted };
  };

  it("a refused flag is a warning, and the filters it replaces still go", async () => {
    const { gmail, deleted } = gmailRefusing((c) => Boolean(c.query));
    const res = await applySync(gmail, { keep: [], create: wanted, remove: [stale] }, new Set(["old"]));
    expect(res.errors).toEqual([]);
    expect(res.warnings).toEqual(["Needs you: Invalid label"]);
    expect(deleted).toEqual(["old"]);
  });

  it("a refused filing filter still holds back every removal", async () => {
    const { gmail, deleted } = gmailRefusing((c) => Boolean(c.negatedQuery?.includes("review_requested@noreply.github.com")));
    const res = await applySync(gmail, { keep: [], create: wanted, remove: [stale] }, new Set(["old"]));
    // every filter that takes GitHub's mail out of the inbox names GitHub's reasons: the GitHub route and software invoices
    expect(res.errors).toEqual(["GitHub, out of the inbox: Invalid label", "Software invoices, out of the inbox: Invalid label"]);
    expect(res.warnings).toEqual([]);
    expect(deleted).toEqual([]);
  });
});

describe("codes and sign-in alerts", () => {
  const security = compileRoutes(policy).routes.find((r) => r.id === "security-codes")!;

  it("files a confirmation code and a new-login alert as account mail", () => {
    expect(routeClaims(security, "Fly.io No Reply <noreply@fly.io>", "Your Fly.io confirmation code")).toBe(true);
    expect(routeClaims(security, "DoorDash <no-reply@doordash.com>", "New login to your DoorDash account")).toBe(true);
  });

  it("keeps a confirmation code from a sender that skips the inbox", () => {
    const out = buildFilters(policy).find((f) => f.id === "dev-other:out")!;
    expect(out.criteria.negatedQuery).toContain('"confirmation code"');
  });
});

describe("what a receipt says a filter matches", () => {
  it("names the senders first, then recipients, subject words and the search", () => {
    expect(criteriaSummary({ from: "github.com", negatedQuery: "subject:invoice" })).toEqual({ kind: "from", text: "github.com" });
    expect(criteriaSummary({ to: "team@example.com" })).toEqual({ kind: "to", text: "team@example.com" });
    expect(criteriaSummary({ subject: "receipt" })).toEqual({ kind: "subject", text: "receipt" });
    const flag = buildFilters(policy).find((f) => f.origin === "attention")!;
    expect(criteriaSummary(flag.criteria)).toEqual({ kind: "matches", text: flag.criteria.query });
    expect(criteriaSummary({})).toBeNull();
  });
});
