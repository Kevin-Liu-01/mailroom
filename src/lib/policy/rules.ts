import { ACTION_LABEL, AI_LABEL, CATEGORY_IDS, LABEL_BY_CATEGORY, querySafeSender, type CategoryId, type PolicyConfig } from "./schema";
import { compileRoutes, formatSenders, type CompiledRoute } from "./routes";
import { attentionGuard, attentionQuery, inboxKeepQuery, policyPeople } from "./attention";

export type Rule = {
  id: string;
  kind: "archive" | "trash" | "read" | "importance";
  query: string;
  addLabelIds: string[];
  removeLabelIds: string[];
  /** Human explanation shown in the UI and receipts. */
  why: string;
};

export type LabelMap = Record<string, string>; // label name -> Gmail label id

const q = (label: string) => `label:"${label}"`;
const orLabels = (labels: string[]) => "(" + labels.map(q).join(" OR ") + ")";

function labelsFor(ids: CategoryId[]): string[] {
  return ids.map((id) => LABEL_BY_CATEGORY[id]).filter((l): l is string => Boolean(l));
}

/** People whose mail no rule archives or trashes: the senders you protect, family, and work. */
function peopleGuard(policy: PolicyConfig): string {
  const people = policyPeople(policy);
  return people.length ? ` -from:(${people.join(" OR ")})` : "";
}

/**
 * Build the deterministic rule set for a policy. Every rule is a Gmail search plus a label change,
 * which is exactly what Gmail's batchModify needs and what a human can re-run by hand to verify.
 * Trash means Gmail Trash (30-day recovery). Nothing here deletes permanently.
 * No rule archives, marks read or trashes mail that needs you (attention.ts).
 */
export function buildRules(policy: PolicyConfig): Rule[] {
  const rules: Rule[] = [];
  const a = policy.aging;
  const protectedLabels = new Set(labelsFor(policy.categories.protected));
  const needsYou = attentionGuard(policy);
  // A trash rule never touches mail you sent, mail that also carries a protected label, or mail from people you named.
  const trashGuard = ` -in:sent${[...protectedLabels].map((l) => ` -${q(l)}`).join("")}${peopleGuard(policy)}${needsYou}`;

  for (const label of labelsFor(policy.categories.skipInbox)) {
    rules.push({
      id: `archive-stragglers:${label}`,
      kind: "archive",
      // Mail Jev labeled and left in the inbox stays there: Jev already decided it should.
      query: `in:inbox ${q(label)} older_than:${a.archiveStragglersAfterDays}d -${q(AI_LABEL)}${peopleGuard(policy)}${needsYou}`,
      addLabelIds: [],
      removeLabelIds: ["INBOX"],
      why: `${label} mail leaves the inbox after ${a.archiveStragglersAfterDays} days if a filter missed it, unless it needs you or Jev kept it there.`,
    });
  }

  const trash = (id: string, labels: string[], days: number | null, why: string) => {
    if (days === null || labels.length === 0) return;
    const blocked = labels.filter((l) => protectedLabels.has(l));
    if (blocked.length) return; // never build a trash rule that names a protected label
    rules.push({
      id,
      kind: "trash",
      query: `${labels.length === 1 ? q(labels[0]) : orLabels(labels)} older_than:${days}d -in:trash -is:starred${trashGuard}`,
      addLabelIds: ["TRASH"],
      removeLabelIds: ["INBOX", "UNREAD"],
      why,
    });
  };
  trash("trash-security-codes", labelsFor(["security"]), a.trashSecurityCodesAfterDays, `Codes and sign-in alerts expire, so they go to Trash after ${a.trashSecurityCodesAfterDays} days.`);
  trash("trash-dev-notices", labelsFor(["dev"]), a.trashDevAfterDays, `CI and deploy notices go to Trash after ${a.trashDevAfterDays} days.`);
  trash("trash-social-notices", labelsFor(["social"]), a.trashSocialAfterDays, `Social notifications go to Trash after ${a.trashSocialAfterDays} days.`);
  trash("trash-old-marketing", labelsFor(["marketing"]), a.trashMarketingAfterDays, `Promotions go to Trash after ${a.trashMarketingAfterDays} days.`);

  const read = (id: string, query: string, days: number | null, why: string) => {
    if (days === null) return;
    rules.push({ id, kind: "read", query: `${query} is:unread older_than:${days}d -in:trash${needsYou}`, addLabelIds: [], removeLabelIds: ["UNREAD"], why });
  };
  read("mark-read-old-promotions", "category:promotions", a.markReadPromotionsAfterDays, `Unread promotions stop counting toward the unread badge after ${a.markReadPromotionsAfterDays} days.`);
  read("mark-read-old-social", "category:social", a.markReadSocialAfterDays, `Unread social notifications stop counting after ${a.markReadSocialAfterDays} days.`);
  read("mark-read-old-updates", "category:updates", a.markReadUpdatesAfterDays, `Unread automated updates stop counting after ${a.markReadUpdatesAfterDays} days.`);

  for (const [domain, days] of Object.entries(policy.senders.trashAfterDays)) {
    if (policy.senders.protected.includes(domain) || !querySafeSender(domain)) continue;
    rules.push({
      id: `trash-sender:${domain}`,
      kind: "trash",
      query: `from:${domain} older_than:${days}d -in:trash -is:starred${trashGuard}`,
      addLabelIds: ["TRASH"],
      removeLabelIds: ["INBOX", "UNREAD"],
      why: `You decided mail from ${domain} is disposable after ${days} days.`,
    });
  }
  const heavyPromo = policy.senders.heavyPromo.filter(querySafeSender);
  if (heavyPromo.length) {
    rules.push({
      id: "demote-heavy-promos",
      kind: "importance",
      query: `from:(${heavyPromo.join(" OR ")}) is:important -in:trash`,
      addLabelIds: [],
      removeLabelIds: ["IMPORTANT"],
      why: "Heavy promotional senders never count as important, so they stop surfacing above real mail.",
    });
  }
  return rules;
}

/** Resolve rule label names to ids once the mailbox labels exist. */
export function resolveRule(rule: Rule, labels: LabelMap): Rule {
  const resolve = (ids: string[]) => ids.map((id) => labels[id] ?? id);
  return { ...rule, addLabelIds: resolve(rule.addLabelIds), removeLabelIds: resolve(rule.removeLabelIds) };
}

/** The Gmail filters this policy wants to exist, expressed as (criteria, action) pairs. */
export type FilterSpec = {
  id: string;
  name: string;
  origin: CompiledRoute["origin"] | "attention";
  criteria: { from?: string; to?: string; subject?: string; query?: string; negatedQuery?: string };
  action: { addLabelNames: string[]; removeLabelIds: string[] };
};

/** What a receipt shows for a filter: its senders, else its recipients, subject words or search. */
export function criteriaSummary(c: FilterSpec["criteria"]): { kind: "from" | "to" | "subject" | "matches"; text: string } | null {
  if (c.from) return { kind: "from", text: c.from };
  if (c.to) return { kind: "to", text: c.to };
  if (c.subject) return { kind: "subject", text: c.subject };
  if (c.query) return { kind: "matches", text: c.query };
  return null;
}

/**
 * Gmail documents no limit on a filter's criteria; it has accepted 2,068 characters. A filter that would pass this
 * budget splits its senders over several filters instead.
 */
export const FILTER_CRITERIA_BUDGET = 1900;

/** Senders in groups whose `from:` text fits in `room` characters. One group when they cannot be split usefully. */
function senderGroups(senders: string[], room: number): string[][] {
  if (!senders.length || formatSenders(senders).length <= room || room < 200) return [senders];
  const groups: string[][] = [[]];
  for (const t of senders) {
    const last = groups[groups.length - 1];
    if (last.length && formatSenders([...last, t]).length > room) groups.push([t]);
    else last.push(t);
  }
  return groups;
}

/**
 * Gmail filters for a policy's routes, with every overlap resolved (see routes.ts). Gmail lets a filter apply only one
 * user label, so a route with a sub-label becomes two filters with the same criteria: one files into the category, the
 * other adds the sub-label. A route whose category skips the inbox gets one more, which takes everything it files out
 * of the inbox (and off important) except mail that needs you, codes and sign-in alerts, and the people you named.
 * Gmail has no filter that puts mail back in the inbox, so that exception must live in every such filter. A last
 * filter flags mail that needs you and moves it to Primary.
 */
export function buildFilters(policy: PolicyConfig): FilterSpec[] {
  const specs = compileRoutes(policy).routes.flatMap((r) => {
    const [parent, child] = r.labels;
    const skips = r.removeSystem.includes("INBOX");
    const out: FilterSpec[] = [{ id: r.id, name: r.name, origin: r.origin, criteria: r.criteria, action: { addLabelNames: [parent, ...r.addSystem], removeLabelIds: skips ? [] : r.removeSystem } }];
    if (child) out.push({ id: `${r.id}:sub`, name: r.name, origin: r.origin, criteria: r.criteria, action: { addLabelNames: [child], removeLabelIds: [] } });
    if (skips) {
      const negatedQuery = [r.criteria.negatedQuery, inboxKeepQuery(policy, r.senders)].filter(Boolean).join(" OR ");
      const room = FILTER_CRITERIA_BUDGET - (r.criteria.subject?.length ?? 0) - negatedQuery.length;
      senderGroups(r.senders, room).forEach((senders, i) => out.push({
        id: `${r.id}:out${i ? i + 1 : ""}`, name: `${r.name}, out of the inbox`, origin: r.origin,
        criteria: { ...r.criteria, ...(senders.length ? { from: formatSenders(senders) } : {}), negatedQuery },
        action: { addLabelNames: [], removeLabelIds: r.removeSystem },
      }));
    }
    return out;
  });
  const flag = attentionQuery(policy);
  // Promotions never need you, whatever their subject says.
  if (flag) specs.push({ id: "attention", name: "Needs you", origin: "attention", criteria: { query: `(${flag}) -category:promotions` }, action: { addLabelNames: [ACTION_LABEL, "CATEGORY_PERSONAL"], removeLabelIds: [] } });
  return specs;
}

export const ALL_TAXONOMY_LABELS = CATEGORY_IDS.map((id) => LABEL_BY_CATEGORY[id]).filter((l): l is string => Boolean(l));
