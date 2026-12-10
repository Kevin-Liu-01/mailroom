import Link from "next/link";
import { ListChecks, ScanSearch, Trash2, Users } from "lucide-react";
import { redirect } from "next/navigation";
import { and, desc, eq, gte } from "drizzle-orm";
import { auth } from "@/auth";
import { db, schema } from "@/db";
import { senderOverview } from "@/lib/engine/senders";
import { buildRules } from "@/lib/policy/rules";
import { ScanButton, SenderTable } from "@/components/app/SenderTable";
import { DisposableList } from "@/components/app/DisposableList";
import { daysAgo, num } from "@/lib/format";
import { Meta, PageHead, SectionTitle, StatStrip } from "@/components/app/Bits";

export const dynamic = "force-dynamic";

export default async function TrashPage() {
  const session = await auth();
  if (!session?.user?.id) redirect("/");
  const userId = session.user.id;
  const [mb] = await db.select().from(schema.mailboxes).where(eq(schema.mailboxes.userId, userId)).limit(1);
  if (!mb) redirect("/");
  const senders = await senderOverview(userId, mb.policy);
  const candidates = senders.filter((s) => s.recommendation.rec.startsWith("trash"));
  const reclaimable = candidates.reduce((n, s) => n + s.messages, 0);
  const since = daysAgo(60);
  const judged = await db.select().from(schema.aiJudgments).where(and(eq(schema.aiJudgments.userId, userId), gte(schema.aiJudgments.createdAt, since))).orderBy(desc(schema.aiJudgments.receivedAt)).limit(400);
  const disposable = judged.filter((j) => (j.judgment.disposable ?? 0) >= 0.8 && !j.actions.some((a) => a.includes("trash"))).slice(0, 60);
  const trashRules = buildRules(mb.policy).filter((r) => r.kind === "trash");
  const [lastRun] = await db.select().from(schema.runs).where(and(eq(schema.runs.userId, userId), eq(schema.runs.status, "ok"))).orderBy(desc(schema.runs.startedAt)).limit(1);
  const lastCounts = new Map((lastRun?.summary?.rules ?? []).map((r) => [r.id, r]));

  return (
    <div className="column app-page space-y-[clamp(44px,5vw,72px)]">
      <PageHead icon={Trash2} title="What to trash">
        <Meta icon={Users}>{num(senders.length)} senders scanned</Meta>
      </PageHead>

      <StatStrip items={[
        { value: num(candidates.length), label: "Senders Jev calls disposable", hint: `${num(reclaimable)} messages reclaimable`, icon: Users },
        { value: num(disposable.length), label: "Disposable messages", hint: "Judged 80% or more disposable in 60 days, not yet trashed", icon: ScanSearch },
        { value: num(trashRules.length), label: "Standing trash rules", hint: `Daily, capped at ${num(mb.policy.aging.maxTrashPerRule)} per rule`, icon: ListChecks },
      ]} />

      <section className="space-y-5">
        <SectionTitle icon={Users} action={<ScanButton label={senders.length ? "Rescan Senders" : "Scan Senders"} />}>By sender</SectionTitle>
        <SenderTable rows={senders.map((s) => ({ ...s, lastSeenAt: s.lastSeenAt ? s.lastSeenAt.toISOString() : null, decision: s.decision ?? null }))} mode="trash" />
      </section>

      <section className="space-y-5">
        <SectionTitle icon={ScanSearch}>Messages Jev judged disposable</SectionTitle>
        <DisposableList items={disposable.map((j) => ({ id: j.messageId, threadId: j.threadId, from: j.from, subject: j.subject, receivedAt: j.receivedAt?.toISOString() ?? null, category: j.judgment.category, disposable: j.judgment.disposable ?? 0 }))} />
      </section>

      <section className="space-y-5">
        <SectionTitle icon={ListChecks} sub={<>Change the days or turn a rule off in <Link href="/app/policy" className="text-ink underline">the policy</Link>.</>}>Standing rules</SectionTitle>
        <div className="panel-flush overflow-x-auto">
          <table className="table table--stack">
            <thead><tr><th>Rule</th><th>Gmail search</th><th className="text-right">Last run matched</th></tr></thead>
            <tbody>
              {trashRules.map((r) => (
                <tr key={r.id}>
                  <td className="max-md:col-[1] max-md:row-[1]"><div className="font-mono text-[12.5px] font-bold">{r.id}</div><div className="mt-1 text-[13px] text-muted">{r.why}</div></td>
                  <td className="font-mono text-[12.5px] max-md:text-muted">{r.query}</td>
                  <td className="text-right font-mono max-md:col-[2] max-md:row-[1]" data-unit="matched">{num(lastCounts.get(r.id)?.matched ?? 0)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
