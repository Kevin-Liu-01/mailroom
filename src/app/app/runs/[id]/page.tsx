import { maskIf } from "@/lib/privacy";
import { emailsHidden } from "@/lib/privacy-server";
import { Masked } from "@/components/app/Privacy";
import { CheckCircle2, Clock, Eye, Filter, Flag, ListChecks, Play, Tags, Undo2, XCircle, Zap, type LucideIcon } from "lucide-react";
import { notFound, redirect } from "next/navigation";
import { and, eq } from "drizzle-orm";
import { auth } from "@/auth";
import { db, schema } from "@/db";
import { UndoButton } from "@/components/UndoButton";
import { num, usd, when } from "@/lib/format";
import { CardTitle, Meta, PageHead, SectionTitle, StatStrip } from "@/components/app/Bits";
import { RunBatchMessages } from "@/components/app/RunBatchMessages";
import { RunBatchAudit } from "@/components/app/RunBatchAudit";
import { gmailFor } from "@/lib/engine/run";
import { GmailAuthError } from "@/lib/gmail/client";
import { criteriaSummary, type FilterSpec } from "@/lib/policy/rules";

const SYSTEM_LABELS: Record<string, string> = { TRASH: "Trash", INBOX: "Inbox", UNREAD: "Unread", IMPORTANT: "Important", STARRED: "Starred", SPAM: "Spam" };
const STATUS: Record<string, string> = { ok: "Done", error: "Failed", running: "Running", undone: "Undone" };
const STATUS_ICON: Record<string, LucideIcon> = { ok: CheckCircle2, error: XCircle, running: Clock, undone: Undo2 };

export const dynamic = "force-dynamic";

export default async function RunPage({ params }: { params: Promise<{ id: string }> }) {
  const [session, hidden] = await Promise.all([auth(), emailsHidden()]);
  if (!session?.user?.id) redirect("/");
  const { id } = await params;
  const [run] = await db.select().from(schema.runs).where(and(eq(schema.runs.id, id), eq(schema.runs.userId, session.user.id))).limit(1);
  if (!run) notFound();
  const batches = await db.select().from(schema.runBatches).where(eq(schema.runBatches.runId, id));
  // Label ids read as names when Gmail is reachable; system ids have fixed names.
  const names = new Map<string, string>(Object.entries(SYSTEM_LABELS));
  const filterChanges = run.summary?.filters && (run.summary.filters.created.length || run.summary.filters.deleted.length) ? run.summary.filters : null;
  const undoable = run.mode === "apply" && run.status === "ok" && (batches.length > 0 || Boolean(filterChanges) || Boolean(run.summary?.policyBefore));
  // When Gmail turns the account away, say so once here, rather than once per batch after each list fails to load.
  let gmailDown = false;
  if (batches.length || filterChanges) {
    try { for (const l of await (await gmailFor(session.user.id)).gmail.listLabels()) if (l.type === "user") names.set(l.id, l.name); } catch (err) {
      if (err instanceof GmailAuthError) gmailDown = true; // otherwise labels fall back to their ids
    }
  }
  // Undo replays these changes through Gmail, so it is offered only while Gmail answers.
  const canUndo = undoable && !gmailDown;
  const gmailDownNote = `Gmail turned this account away. Reconnect it from the dashboard to ${batches.length ? (undoable ? "see these emails or undo this run" : "see these emails") : "undo this run"}.`;
  const labelName = (l: string) => names.get(l) ?? l;
  return (
    <div className="column app-page space-y-[clamp(44px,5vw,72px)]">
      <PageHead icon={run.mode === "apply" ? Play : Eye} title={`${run.mode === "apply" ? "Run" : "Preview"} on ${when(run.startedAt)}`}>
        <Meta icon={Zap}>{run.trigger === "cron" ? "Daily" : "Manual"}</Meta>
        <Meta icon={STATUS_ICON[run.status] ?? Clock}>{STATUS[run.status] ?? run.status}</Meta>
        {run.finishedAt ? <Meta icon={Flag}>Finished {when(run.finishedAt)}</Meta> : null}
      </PageHead>
      {run.error ? <p className="panel text-[15px] font-semibold">{run.error}</p> : null}
      {run.summary ? (
        <StatStrip items={[
          { value: num(run.summary.totalApplied), label: "Changed" },
          run.summary.ai ? { value: `${num(run.summary.ai.messagesJudged)} of ${num(run.summary.ai.messagesConsidered)}`, label: "AI judged", hint: `${num(run.summary.ai.labeled)} labeled · ${num(run.summary.ai.archived)} archived · ${num(run.summary.ai.flaggedAction)} flagged` } : null,
          run.summary.ai ? { value: usd(run.summary.ai.estimatedCostUsd), label: "AI cost" } : null,
          { value: `${(run.summary.durationMs / 1000).toFixed(1)}s`, label: "Took" },
        ]} />
      ) : null}
      <section className="space-y-5">
        <SectionTitle icon={Tags} sub={batches.length && gmailDown ? gmailDownNote : undefined} action={canUndo && batches.length ? <UndoButton runId={run.id} /> : null}>What changed, email by email</SectionTitle>
        {batches.length ? batches.map((b) => (
          <section key={b.id} className="panel space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h3 className="flex flex-wrap items-baseline gap-x-3 gap-y-1 text-[16px]">
                <span className="font-mono text-[14px] font-bold">{b.ruleId}</span>
                <span className="text-[14px] font-normal text-muted">{num(b.messageIds.length)} {b.messageIds.length === 1 ? "email" : "emails"}</span>
              </h3>
              <div className="flex flex-wrap gap-1.5">
                {b.addLabelIds.map((l) => <span key={`+${l}`} className={`chip ${l === "TRASH" ? "chip--ink" : "text-ink"}`}>+ {labelName(l)}</span>)}
                {b.removeLabelIds.map((l) => <span key={`-${l}`} className="chip">− {labelName(l)}</span>)}
              </div>
            </div>
            {gmailDown ? null : <RunBatchMessages runId={run.id} batchId={b.id} total={b.messageIds.length} />}
            {run.mode === "apply" && !gmailDown ? <RunBatchAudit runId={run.id} batchId={b.id} total={b.messageIds.length} kind={b.addLabelIds.includes("TRASH") ? "trash" : b.removeLabelIds.includes("INBOX") && !b.addLabelIds.length ? "archive" : "label"} /> : null}
          </section>
        )) : <p className="panel text-[15px] text-muted">{run.mode === "dry-run" ? "Previews send nothing to Gmail." : filterChanges ? "No email was relabeled. This run changed Gmail filters only." : "No changes were needed."}</p>}
      </section>
      {run.summary?.filters && (run.summary.filters.created.length || run.summary.filters.deleted.length) ? (
        <section className="panel space-y-5">
          <CardTitle icon={Filter} action={canUndo && !batches.length ? <UndoButton runId={run.id} /> : null}>Gmail filters</CardTitle>
          {gmailDown && !batches.length && undoable ? <p className="text-[13px] text-muted">{gmailDownNote}</p> : null}
          <div className="grid grid-cols-1 gap-x-10 gap-y-6 text-[14px] sm:grid-cols-2">
            {([["Created", run.summary.filters.created], ["Removed", run.summary.filters.deleted]] as const).map(([title, list]) => (
              <div key={title} className="min-w-0">
                <p className="mb-2 text-muted">{title} <span className="font-mono text-ink">{list.length}</span></p>
                <ul className="rows list-none p-0">
                  {list.map((f) => {
                    const c = criteriaSummary(f.criteria as FilterSpec["criteria"]);
                    const adds = (f.action.addLabelIds ?? []).map(labelName).filter((l) => !/^[A-Z_]+$/.test(l));
                    return (
                      <li key={f.id} className="min-w-0 py-2">
                        <span className="font-semibold">{adds.join(" + ") || f.name || "Filter"}</span>
                        {c ? <span className="block truncate font-mono text-[12px] text-muted" title={maskIf(hidden, c.text)}>{c.kind} <Masked text={c.text} /></span> : null}
                      </li>
                    );
                  })}
                  {list.length ? null : <li className="py-2 text-muted">None</li>}
                </ul>
              </div>
            ))}
          </div>
          {run.summary.policyBefore ? <p className="text-[13px] text-muted">This run also changed your routes. Undo restores the policy as it was.</p> : null}
        </section>
      ) : null}
      {run.summary?.rules.length ? (
        <section className="space-y-5">
          <SectionTitle icon={ListChecks}>Every search this run made</SectionTitle>
          <div className="panel-flush overflow-x-auto">
            <table className="table table--stack">
              <thead><tr><th>Rule</th><th>Gmail search</th><th className="text-right">Matched</th><th className="text-right">Applied</th></tr></thead>
              <tbody>
                {run.summary.rules.map((r) => (
                  <tr key={r.id}>
                    <td className="max-md:col-[1] max-md:row-[1/span_2]"><div className="whitespace-nowrap font-mono text-[12.5px] font-bold">{r.id}</div><div className="mt-0.5 text-[13px] text-muted">{r.kind}</div></td>
                    <td className="text-[12.5px] text-muted">
                      {r.query ? <div className="font-mono">{r.query}</div> : null}
                      {r.error || r.skipped ? <div className={`text-[13px] ${r.error ? "font-semibold text-ink" : ""} ${r.query ? "mt-1" : ""}`}>{r.error ?? r.skipped}</div> : null}
                    </td>
                    <td className="text-right font-mono max-md:col-[2] max-md:row-[1]" data-unit="matched">{num(r.matched)}</td>
                    <td className="text-right font-mono max-md:col-[2] max-md:row-[2]" data-unit="applied">{num(r.applied)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      ) : null}
    </div>
  );
}
