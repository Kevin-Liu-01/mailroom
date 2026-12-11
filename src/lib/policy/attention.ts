/**
 * Mail that needs you, whatever its category: an invitation to a repository or a team, a person writing on your pull
 * request, a service about to pause or suspend an account, a failed payment. Filing still labels it, but it never skips
 * the inbox, a filter moves it to Primary with "Action Needed", and no rule archives it, marks it read or trashes it.
 *
 * Each pattern is a Gmail search, so one text is the filter that flags the mail, the exception in every filter that
 * skips the inbox, and the guard in every rule's search: Gmail evaluates all three the same way. Built-in patterns are
 * generic; your own senders and subject words live in your policy.
 */
import { ACTION_LABEL, querySafeSender, type PolicyConfig } from "./schema";
import { formatTerms, overlap, parseFrom, senderMatches, splitTerms, subjectHas } from "./routes";

export type AttentionPattern = {
  id: string;
  name: string;
  /** Words or quoted phrases, any of which in the subject marks the mail. */
  subject?: string;
  /** Except when the subject has one of these. */
  except?: string;
  /** Addresses, any of which in To or Cc marks the mail. GitHub says why it wrote in a Cc address. */
  to?: string;
  /** Only mail from these senders. */
  from?: string;
  /** Never mail from these senders. */
  exceptFrom?: string;
};

export const ATTENTION_PATTERNS: AttentionPattern[] = [
  {
    id: "invitations", name: "Invitations",
    subject: '"invited you to" OR "been invited" OR "invitation to join"',
    // a social network's "invited you to follow a page" or "to connect" is not an invitation to anything you share
    except: '"to follow" OR "to connect"',
  },
  {
    id: "github-people", name: "People on GitHub",
    // A review request, a mention, an assignment, or someone writing on a thread you opened or answered. Bots
    // (vercel[bot], dependabot[bot]) write there too, and stay filed.
    from: "notifications@github.com",
    to: "review_requested@noreply.github.com OR mention@noreply.github.com OR team_mention@noreply.github.com OR assign@noreply.github.com OR author@noreply.github.com OR comment@noreply.github.com OR manual@noreply.github.com",
    exceptFrom: "bot",
  },
  { id: "mentions", name: "Mentions", subject: '"mentioned you"' },
  {
    id: "account-deadlines", name: "Account deadlines",
    subject: '"action required" OR "action needed" OR "action advised" OR suspended OR "be paused" OR "been paused" OR "about to expire" OR "will expire" OR "has expired" OR "final notice" OR "will be deleted" OR "blocked deployment" OR "new permissions"',
  },
  {
    id: "billing-problems", name: "Billing problems",
    subject: '"payment failed" OR "payment declined" OR "card declined" OR "was declined" OR "past due" OR "unable to charge" OR "renewal failed" OR "running out of" OR "usage limit"',
  },
];

/**
 * Codes and sign-in alerts. They need you only in the minutes after they arrive, so a filter that skips the inbox
 * leaves them there unflagged, and they age out like the rest of their category.
 */
export const SIGN_IN_SUBJECT =
  '"sign-in" OR "new login" OR "new device" OR "verification code" OR "confirmation code" OR "login code" OR "verify your" OR "password reset" OR "oauth application" OR "access token"';

const or = (terms: string[]) => terms.join(" OR ");

/** One pattern as the Gmail search it runs. */
export function patternSearch(p: AttentionPattern): string {
  const parts: string[] = [];
  if (p.from) parts.push(`from:(${or(splitTerms(p.from))})`);
  if (p.to) parts.push(`to:(${or(splitTerms(p.to))})`);
  if (p.subject) parts.push(`subject:(${formatTerms(splitTerms(p.subject))})`);
  if (!parts.length) return "";
  if (p.except) parts.push(`-subject:(${formatTerms(splitTerms(p.except))})`);
  if (p.exceptFrom) parts.push(`-from:(${or(splitTerms(p.exceptFrom))})`);
  return parts.length > 1 ? `(${parts.join(" ")})` : parts[0];
}

/** The patterns a policy runs: the built-ins it has not turned off, and its own senders and subject words. */
export function attentionPatterns(policy: PolicyConfig): AttentionPattern[] {
  const off = new Set(policy.attention.builtinsOff);
  const out = ATTENTION_PATTERNS.filter((p) => !off.has(p.id));
  // only entries Gmail cannot read as syntax: they are joined into one search
  const senders = policy.attention.senders.map((s) => s.trim().toLowerCase()).filter(querySafeSender);
  if (senders.length) out.push({ id: "your-senders", name: "Your senders", from: or(senders) });
  const subjects = policy.attention.subjects.map((s) => s.replace(/["(){}]/g, " ").replace(/\s+/g, " ").trim()).filter((s) => s.length > 1);
  if (subjects.length) out.push({ id: "your-subjects", name: "Your subject words", subject: or(subjects.map((s) => (/\s/.test(s) ? `"${s}"` : s))) });
  return out;
}

/** The Gmail search for mail that needs you under this policy, or "" when every pattern is off. */
export function attentionQuery(policy: PolicyConfig): string {
  return or(attentionPatterns(policy).map(patternSearch).filter(Boolean));
}

/** The people no rule archives or trashes: the senders you protect, family, and work. */
export function policyPeople(policy: PolicyConfig): string[] {
  return [...new Set([...policy.senders.protected, ...policy.senders.family, ...policy.senders.work])].filter(querySafeSender);
}

/**
 * What a filter that skips the inbox must leave there: mail that needs you, codes and sign-in alerts, and mail from
 * the people you named. Gmail has no filter that puts mail back in the inbox, so the exception lives in each one, and
 * a filter for `senders` carries only the parts their mail can match: GitHub's reasons only where GitHub is a sender.
 */
export function inboxKeepQuery(policy: PolicyConfig, senders: string[] = []): string {
  const reaches = (from?: string) => !from || !senders.length || splitTerms(from).some((t) => senders.some((s) => overlap(t.toLowerCase(), s) !== null));
  const patterns = attentionPatterns(policy).filter((p) => reaches(p.from));
  const people = policyPeople(policy).filter((t) => reaches(t));
  return or([...patterns.map(patternSearch).filter(Boolean), `subject:(${SIGN_IN_SUBJECT})`, people.length ? `from:(${or(people)})` : ""].filter(Boolean));
}

/** What a rule appends so it never archives, marks read or trashes mail that needs you, flagged or not. */
export function attentionGuard(policy: PolicyConfig): string {
  const q = attentionQuery(policy);
  return ` -label:"${ACTION_LABEL}"${q ? ` -(${q})` : ""}`;
}

/** Which pattern, if any, marks a message. Mirrors the Gmail search closely enough to test the patterns in code. */
export function attentionMatch(policy: PolicyConfig, msg: { from: string; subject: string; to?: string; cc?: string }): AttentionPattern | null {
  const f = parseFrom(msg.from);
  const recipients = `${msg.to ?? ""},${msg.cc ?? ""}`.toLowerCase();
  const anySender = (expr?: string) => splitTerms(expr).some((t) => senderMatches(t.toLowerCase(), f));
  const anySubject = (expr?: string) => splitTerms(expr).some((t) => subjectHas(t, msg.subject));
  return attentionPatterns(policy).find((p) =>
    Boolean(p.from || p.to || p.subject)
    && (!p.from || anySender(p.from))
    && (!p.to || splitTerms(p.to).some((t) => recipients.includes(t.toLowerCase())))
    && (!p.subject || anySubject(p.subject))
    && !anySubject(p.except)
    && !anySender(p.exceptFrom),
  ) ?? null;
}
