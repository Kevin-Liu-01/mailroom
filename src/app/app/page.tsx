import Link from "next/link";
import { redirect } from "next/navigation";
import { and, desc, eq, gte, sql } from "drizzle-orm";
import { AlertTriangle, ArrowRight, ArrowUpRight, CheckCircle2, Clock, Coins, Eye, Flag, History, Inbox, LogOut, MailOpen, Play, PlugZap, Search, Sparkles, Trash2, Users, XCircle } from "lucide-react";
import { LABEL_BY_CATEGORY, type CategoryId } from "@/lib/policy/schema";
import type { RunStatus } from "@/db/schema";
import { auth } from "@/auth";
import { db, schema } from "@/db";
import { GmailMark } from "@/components/GmailMark";
import { RunControls } from "@/components/RunControls";
import { ScheduleToggle } from "@/components/ScheduleToggle";
import { UndoButton } from "@/components/UndoButton";
import { DisconnectButton } from "@/components/DisconnectButton";
import { SignInButton } from "@/components/SignInButton";
import { SearchBox } from "@/components/app/SearchBox";
import { LabelBars, TabStack, VolumeBars } from "@/components/app/Charts";
import { RefreshStats } from "@/components/app/RefreshStats";
import { Bars, CardTitle, Empty, Meta, Meter, PageHead, SectionTitle, SenderMark, StatStrip } from "@/components/app/Bits";
import { KeyCard } from "@/components/app/KeyCard";
import { resolveKey } from "@/lib/ai/client";
import { latestSnapshot } from "@/lib/engine/stats";
import { gmailFor } from "@/lib/engine/run";
import { mapLimit } from "@/lib/gmail/client";
import { summarizeThread } from "@/lib/search/threads";
import { senderOverview } from "@/lib/engine/senders";
import { USD_PER_INPUT_TOKEN } from "@/lib/ai/triage";
import { daysAgo, num, pct, usd, when } from "@/lib/format";
import { AccountHeading, Masked } from "@/components/app/Privacy";

export const dynamic = "force-dynamic";

const chartTitle = "mb-3 text-[14px] text-muted";
const STATUS: Record<RunStatus, string> = { ok: "Done", error: "Failed", running: "Running", undone: "Undone" };

export default async function Dashboard() {
  const session = await auth();
  if (!session?.user?.id) redirect("/");
  const userId = session.user.id;
  const [mailbox] = await db.select().from(schema.mailboxes).where(eq(schema.mailboxes.userId, userId)).limit(1);
  if (!mailbox) redirect("/");

  const [runs, agg, stats, senders] = await Promise.all([
    db.select().from(schema.runs).where(eq(schema.runs.userId, userId)).orderBy(desc(schema.runs.startedAt)).limit(10),
    db.select({ tokens: sql<number>`coalesce(sum(${schema.aiJudgments.inputTokens}), 0)`, judged: sql<number>`count(*)` }).from(schema.aiJudgments).where(eq(schema.aiJudgments.userId, userId)).then((r) => r[0]),
    latestSnapshot(userId),
    senderOverview(userId, mailbox.policy),
  ]);
  const needsReauth = mailbox.status === "needs_reauth";
  const jevKey = await resolveKey(userId);
  const keyState = { hasKey: Boolean(jevKey), source: jevKey?.source ?? null, last4: jevKey?.source === "own" ? jevKey.key.slice(-4) : null };
  const since = daysAgo(14);
  const recent = await db.select().from(schema.aiJudgments).where(and(eq(schema.aiJudgments.userId, userId), gte(schema.aiJudgments.createdAt, since))).orderBy(desc(schema.aiJudgments.receivedAt)).limit(300);
  // One row per conversation, newest first, and nothing the user has already answered.
  const seenThreads = new Set<string>();
  const attention = recent
    .filter((j) => j.actions.some((a) => a.endsWith("flag:action")) && !j.judgment.repliedAfter)
    .filter((j) => { const key = j.threadId ?? j.messageId; if (seenThreads.has(key)) return false; seenThreads.add(key); return true; })
    .slice(0, 8);
  // Read state and who spoke last, from Gmail now rather than from judgment time, so the list is what is actually still needed.
  const live = new Map<string, { unread: boolean; lastFromMe: boolean | null }>();
  if (!needsReauth) {
    try {
      const { gmail, email } = await gmailFor(userId);
      await mapLimit(attention, 6, async (j) => {
        const [meta, thread] = await Promise.all([
          gmail.getMessageMeta(j.messageId, ["From"]).catch(() => null),
          j.threadId ? gmail.getThreadMeta(j.threadId).then((t) => summarizeThread(t.messages, email)).catch(() => null) : Promise.resolve(null),
        ]);
        live.set(j.messageId, { unread: meta ? meta.labelIds.includes("UNREAD") : false, lastFromMe: thread ? thread.lastFromMe : null });
      });
    } catch { /* the dashboard still renders without live state */ }
  }
  const needed = attention.filter((j) => live.get(j.messageId)?.lastFromMe !== true);
  const unseen = needed.filter((j) => live.get(j.messageId)?.unread).length;
  const byCategory = new Map<string, number>();
  for (const j of recent) byCategory.set(j.judgment.category, (byCategory.get(j.judgment.category) ?? 0) + 1);
  const categoryRows = [...byCategory.entries()].sort((a, b) => b[1] - a[1]).slice(0, 6).map(([id, count]) => ({ label: LABEL_BY_CATEGORY[id as CategoryId] ?? id, value: count }));
  const avg = (k: "categoryConfidence" | "needsAction" | "automated" | "disposable") => (recent.length ? recent.reduce((n, j) => n + (j.judgment[k] ?? 0), 0) / recent.length : 0);
  const trashCandidates = senders.filter((s) => s.recommendation.rec.startsWith("trash") && !s.decision);
  const reclaimable = trashCandidates.reduce((n, s) => n + s.messages, 0);
  const decided = senders.filter((s) => s.decision).length;
  const spend = usd(Number(agg?.tokens ?? 0) * USD_PER_INPUT_TOKEN);
  const judged = num(Number(agg?.judged ?? 0));

  return (
    <div className="column app-page space-y-[clamp(44px,5vw,72px)]">
      <PageHead logo={<GmailMark size={30} />} heading={<AccountHeading email={mailbox.email} />} actions={<ScheduleToggle enabled={mailbox.scheduleEnabled} />}>
        <Meta icon={PlugZap}>{needsReauth ? "Needs reconnect" : mailbox.status === "active" ? "Connected" : "Paused"}</Meta>
        <Meta icon={Clock}>Last run {when(mailbox.lastRunAt)}</Meta>
      </PageHead>

      {needsReauth ? (
        <div className="panel flex flex-wrap items-center justify-between gap-4">
          <p className="flex items-center gap-2 text-[15px] font-semibold"><AlertTriangle size={15} className="shrink-0" aria-hidden="true" />Gmail access expired or was revoked. Reconnect to keep the schedule running.</p>
          <SignInButton label="Reconnect Gmail" />
        </div>
      ) : null}

      {!jevKey ? <KeyCard initial={keyState} /> : null}

      <StatStrip items={[
        stats && { value: num(stats.inbox.threads), label: "In your inbox", icon: Inbox },
        stats && { value: num(stats.inbox.unread), label: "Unread", icon: MailOpen },
        stats && { value: num(stats.system.TRASH?.threads ?? 0), label: "In Trash", icon: Trash2 },
        { value: spend, label: "Spent on Jev", hint: `${judged} judged`, icon: Coins },
      ]} />

      <section className="space-y-5">
        <SectionTitle icon={Sparkles}>Search</SectionTitle>
        <SearchBox />
      </section>

      <RunControls disabled={needsReauth} />

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <section className="panel space-y-7 lg:col-span-2">
          <CardTitle icon={Inbox} action={<RefreshStats label={stats ? "Refresh" : "Count My Mailbox"} />}>Mailbox</CardTitle>
          {stats ? (
            <div className="grid grid-cols-1 gap-x-12 gap-y-9 sm:grid-cols-2">
              <div className="space-y-9">
                <div><p className={chartTitle}>Inbox tabs</p><TabStack tabs={stats.tabs} /></div>
                <div><p className={chartTitle}>Received, last 14 days</p><VolumeBars daily={stats.daily} /></div>
              </div>
              <div><p className={chartTitle}>Largest labels</p><LabelBars labels={stats.labels} /></div>
            </div>
          ) : <p className="text-[15px] text-muted">Counting takes about ten seconds.</p>}
          {stats ? <p className="text-[13px] text-muted">Counted {when(stats.takenAt)} · {num(stats.profile.messagesTotal)} messages in all</p> : null}
        </section>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-1">
          <Link href="/app/trash" className="panel flex flex-col">
            <h2 className="flex items-center gap-3 text-[18px] leading-tight"><span className="tile tile--sm" aria-hidden="true"><Trash2 size={16} aria-hidden="true" /></span>What to trash<ArrowRight size={16} className="ml-auto" aria-hidden="true" /></h2>
            {senders.length ? (
              <>
                <p className="num mt-auto pt-8 text-[clamp(36px,3.4vw,52px)] leading-none">{num(reclaimable)}</p>
                <p className="mt-2 text-[14px] text-muted">messages from {trashCandidates.length} senders you never open</p>
              </>
            ) : <p className="mt-2 text-[14px] text-muted">Scan senders to see what is safe to trash.</p>}
          </Link>
          <Link href="/app/senders" className="panel flex flex-col">
            <h2 className="flex items-center gap-3 text-[18px] leading-tight"><span className="tile tile--sm" aria-hidden="true"><Users size={16} aria-hidden="true" /></span>Senders<ArrowRight size={16} className="ml-auto" aria-hidden="true" /></h2>
            {senders.length ? (
              <>
                <p className="num mt-auto pt-8 text-[clamp(36px,3.4vw,52px)] leading-none">{num(senders.length)}</p>
                <p className="mt-2 text-[14px] text-muted">senders in 90 days · {decided} decided</p>
              </>
            ) : <p className="mt-2 text-[14px] text-muted">Scan senders to see volume and read rate.</p>}
          </Link>
        </div>
      </div>

      <div className="grid grid-cols-1 items-start gap-x-4 gap-y-[clamp(44px,5vw,72px)] lg:grid-cols-3">
        <section className="space-y-5 lg:col-span-2">
          <SectionTitle icon={Flag} sub={needed.length ? `${unseen} unopened · ${needed.length - unseen} opened but not answered` : undefined} action={<Link href="/app/search?q=mail%20from%20real%20people%20that%20still%20needs%20my%20reply" className="btn btn-sm"><Search size={14} aria-hidden="true" />Find More</Link>}>
            Waiting on you
          </SectionTitle>
          {needed.length ? (
            <ul className="panel-flush rows list-none p-0">
              {needed.map((j) => (
                <li key={j.messageId} className="flex items-start gap-3 px-[clamp(14px,2vw,24px)] py-4">
                  <SenderMark from={j.from ?? ""} />
                  <div className="min-w-0 flex-1">
                    <p className="flex min-w-0 items-center gap-2 font-semibold">
                      <span className="truncate"><Masked text={j.subject} fallback="(no subject)" /></span>
                      {live.get(j.messageId)?.unread ? <span className="chip chip--ink shrink-0">Unread</span> : null}
                    </p>
                    <p className="truncate text-[13.5px] text-muted"><Masked text={j.from} />{j.judgment.threadMessages && j.judgment.threadMessages > 1 ? ` · ${j.judgment.threadMessages} messages` : ""}</p>
                    <div className="mt-2.5 flex flex-wrap items-center gap-x-4 gap-y-2">
                      <Meter value={j.judgment.needsAction} label="Needs action" strong />
                      <Meter value={j.judgment.timeSensitive} label="Time-sensitive" />
                      <span className="chip">{LABEL_BY_CATEGORY[j.judgment.category as CategoryId] ?? j.judgment.category}</span>
                    </div>
                  </div>
                  <a className="btn btn-sm shrink-0" href={`https://mail.google.com/mail/u/0/#all/${j.threadId ?? j.messageId}`} target="_blank" rel="noreferrer">Open <ArrowUpRight size={14} aria-hidden="true" /></a>
                </li>
              ))}
            </ul>
          ) : <Empty icon={Flag}>Nothing is waiting on you.</Empty>}
        </section>
        <section className="space-y-5">
          <SectionTitle icon={Sparkles} sub={recent.length ? `${num(recent.length)} judged in 14 days` : undefined}>Jev</SectionTitle>
          {recent.length ? (
            <div className="panel space-y-6">
              <Bars rows={categoryRows} />
              <div className="border-t border-line pt-5">
                <Bars quiet max={1} rows={([["Category confidence", "categoryConfidence"], ["Automated", "automated"], ["Needs action", "needsAction"], ["Disposable", "disposable"]] as const).map(([label, k]) => ({ label, value: avg(k), hint: pct(avg(k)) }))} />
              </div>
            </div>
          ) : <Empty>Run a preview to see Jev&apos;s first judgments.</Empty>}
        </section>
      </div>

      <section className="space-y-5">
        <SectionTitle icon={History}>Runs</SectionTitle>
        {runs.length ? (
          <div className="panel-flush overflow-x-auto">
            <table className="table table--stack">
              <thead><tr><th>Started</th><th>Mode</th><th>Trigger</th><th>Status</th><th className="text-right">Changed</th><th className="text-right">AI cost</th><th></th></tr></thead>
              <tbody>
                {runs.map((r) => {
                  const mode = r.mode === "apply" ? "Apply" : "Preview";
                  const trigger = r.trigger === "cron" ? "Daily" : "Manual";
                  return (
                    <tr key={r.id}>
                      <td className="whitespace-nowrap max-md:col-[1] max-md:row-[1]"><Link className="underline" href={`/app/runs/${r.id}`}>{when(r.startedAt)}</Link></td>
                      <td className="max-md:hidden"><span className="inline-flex items-center gap-1.5 align-top">{r.mode === "apply" ? <Play size={14} aria-hidden="true" /> : <Eye size={14} aria-hidden="true" />}{mode}</span></td>
                      <td className="max-md:hidden">{trigger}</td>
                      <td className="max-md:col-[1] max-md:row-[2]">
                        {/* On a phone the mode and trigger columns fold into this one. */}
                        <span className="text-muted md:hidden">{mode} · {trigger} · </span>
                        {/* An inline-flex that opens with an icon takes its baseline from the icon; align-top keeps the word on the line. */}
                        {r.status === "error"
                          ? <span className="chip chip--ink align-top"><XCircle size={13} aria-hidden="true" />{STATUS[r.status]}</span>
                          : <span className="inline-flex items-center gap-1.5 align-top">{r.status === "ok" ? <CheckCircle2 size={14} aria-hidden="true" /> : <Clock size={14} aria-hidden="true" />}{STATUS[r.status] ?? r.status}</span>}
                        {r.error ? <span className="mt-1 block max-w-xs truncate text-[12.5px] text-muted" title={r.error}>{r.error}</span> : null}
                      </td>
                      <td className="text-right font-mono max-md:col-[2] max-md:row-[1]" data-unit="changed">{num(r.summary?.totalApplied ?? 0)}</td>
                      <td className="text-right font-mono max-md:col-[2] max-md:row-[2]">{usd(r.summary?.ai?.estimatedCostUsd ?? 0)}</td>
                      <td className="md:py-2 md:text-right">{r.mode === "apply" && r.status === "ok" && (r.summary?.totalApplied ?? 0) > 0 ? <UndoButton runId={r.id} /> : null}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : <Empty icon={History}>No runs yet.</Empty>}
      </section>

      {jevKey ? <KeyCard initial={keyState} /> : null}

      <section className="panel flex flex-wrap items-center justify-between gap-x-8 gap-y-4">
        <div className="min-w-0 flex-[1_1_360px]">
          <h2 className="flex items-center gap-3 text-[18px] leading-tight"><span className="tile tile--sm" aria-hidden="true"><LogOut size={16} aria-hidden="true" /></span>Leave Mailroom</h2>
          <p className="mt-1.5 text-[14px] text-muted">Disconnecting revokes Google access and deletes your data. Gmail keeps its labels and filters.</p>
        </div>
        <DisconnectButton />
      </section>
    </div>
  );
}
