"use client";
import { useMask } from "@/components/app/Privacy";
import { ConfirmButton } from "@/components/Confirm";
import { Bars } from "@/components/app/Bits";
import { SenderMark } from "@/components/app/SenderMark";
import { useCallback, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Check, ExternalLink, RefreshCw, Shield, Trash2, Undo2, UserRound } from "lucide-react";
import type { SenderDecision, SenderJudgment } from "@/db/schema";
import { num, pct, usd, when } from "@/lib/format";
import { CATEGORIES, categoryName } from "@/lib/policy/schema";

const CATS = CATEGORIES.filter((c) => c.label) as unknown as { id: string; label: string }[];

export type SenderRow = {
  domain: string; displayName: string | null; messages: number; unread: number; inInbox: number; lastSeenAt: string | Date | null; sampleSubjects: string[]; listUnsubscribe: string | null;
  judgment: SenderJudgment | null; decision: SenderDecision; trashAfterDays: number | null; recommendation: { rec: "protect" | "trash-old" | "trash-all" | "keep"; reason: string };
};

// What a sender's decision means, for the line under the table after a click.
const DECIDED: Record<string, string> = {
  protect: "is protected", "trash-old": "goes to Trash after 30 days", "trash-all": "goes to Trash", "heavy-promo": "is a heavy promotional sender",
  work: "is a work sender", family: "is a person you know",
};

const REC_LABEL: Record<SenderRow["recommendation"]["rec"], { text: string; cls: string }> = {
  "trash-all": { text: "Could trash all", cls: "chip--ink" },
  "trash-old": { text: "Could trash after 30 days", cls: "chip--ink" },
  protect: { text: "Protect", cls: "text-ink" },
  keep: { text: "Keep", cls: "" },
};

const FILTER_LABEL: Record<SenderRow["recommendation"]["rec"], string> = {
  "trash-all": "Could Trash All", "trash-old": "Could Trash After 30 Days", protect: "Protect", keep: "Keep",
};

function unsubscribeUrl(h: string | null): string | null {
  if (!h) return null;
  const m = h.match(/<(https?:[^>]+)>/);
  return m?.[1] ?? null;
}

export function SenderTable({ rows, mode }: { rows: SenderRow[]; mode: "trash" | "all" }) {
  const mask = useMask();
  const router = useRouter();
  const [busy, setBusy] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const [lastRun, setLastRun] = useState<string | null>(null);
  const [filter, setFilter] = useState<"all" | "trash-all" | "trash-old" | "protect" | "keep">(mode === "trash" ? "all" : "all");
  const [query, setQuery] = useState("");

  // "All" means every sender here, or on the trash page every sender up for trash.
  const inAll = useCallback((r: SenderRow) => (mode === "trash" ? r.recommendation.rec.startsWith("trash") || Boolean(r.decision?.startsWith("trash")) : true), [mode]);
  const shown = useMemo(() => rows.filter((r) => (filter === "all" ? inAll(r) : r.recommendation.rec === filter)).filter((r) => !query || `${r.domain} ${r.displayName ?? ""}`.toLowerCase().includes(query.toLowerCase())), [rows, filter, query, inAll]);
  const reclaimable = useMemo(() => shown.filter((r) => r.recommendation.rec.startsWith("trash")).reduce((n, r) => n + r.messages, 0), [shown]);

  async function decide(domain: string, decision: SenderDecision, applyNow = false, trashAfterDays = 30) {
    setBusy(domain); setMsg(null);
    const res = await fetch("/api/senders/decide", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ domain, decision, applyNow, trashAfterDays }) });
    const json = (await res.json()) as { applied?: { runId: string; messages: number } | null; error?: string };
    if (json.error) setMsg(json.error);
    else if (json.applied) { setMsg(`Trashed ${json.applied.messages} from ${domain}.`); if (json.applied.runId) setLastRun(json.applied.runId); }
    else setMsg(decision ? `${domain} ${DECIDED[decision] ?? decision}. The next run applies it.` : `${domain} has no decision now.`);
    setBusy(null); router.refresh();
  }
  async function fileAs(domain: string, category: string) {
    if (!category) return;
    setBusy(domain); setMsg(null);
    const res = await fetch("/api/senders/route", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ sender: domain, category }) });
    const json = (await res.json()) as { runId?: string | null; created?: number; deleted?: number; error?: string };
    if (json.error) setMsg(json.error);
    else { setMsg(`Gmail's filters now file ${domain} as ${CATS.find((c) => c.id === category)?.label}.`); if (json.runId) setLastRun(json.runId); }
    setBusy(null); router.refresh();
  }
  async function undo() {
    if (!lastRun) return;
    await fetch(`/api/runs/${lastRun}/undo`, { method: "POST" });
    setLastRun(null); setMsg("Undone."); router.refresh();
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-3">
        <div className="flex flex-wrap gap-1.5" role="group" aria-label="Show">
          {(["all", "trash-all", "trash-old", "protect", "keep"] as const).map((f) => (
            <button key={f} type="button" className="toggle" aria-pressed={filter === f} onClick={() => setFilter(f)}>{f === "all" ? (mode === "trash" ? "Recommended" : "All Senders") : FILTER_LABEL[f]} <span className="font-mono text-[12px]">{rows.filter((r) => (f === "all" ? inAll(r) : r.recommendation.rec === f)).length}</span></button>
          ))}
        </div>
        <input className="input h-8 text-[13.5px] sm:ml-auto sm:w-[260px]" placeholder="Filter senders" aria-label="Filter senders" value={query} onChange={(e) => setQuery(e.target.value)} />
      </div>
      {mode === "trash" ? <p className="text-[14px] text-muted">The recommended senders sent <span className="font-mono text-ink">{num(reclaimable)}</span> messages. Nothing changes until you pick an action.</p> : null}
      <div className="flex min-h-8 flex-wrap items-center gap-3 text-[14px]">{msg ? <span className="flex items-center gap-1.5"><Check size={14} aria-hidden="true" /> {msg}</span> : null}{lastRun ? <button className="btn btn-sm" onClick={undo}><Undo2 size={14} aria-hidden="true" />Undo</button> : null}</div>
      <div className="panel-flush overflow-x-auto">
        <table className="table table--stack">
          <thead><tr><th>Sender</th><th className="text-right">Messages</th><th>Unread</th><th>Jev</th><th>Recommendation</th><th></th></tr></thead>
          <tbody>
            {shown.map((r) => {
              const rec = REC_LABEL[r.recommendation.rec];
              const unsub = unsubscribeUrl(r.listUnsubscribe);
              const unreadRatio = r.messages ? r.unread / r.messages : 0;
              return (
                <tr key={r.domain}>
                  <td className="max-md:col-[1] max-md:row-[1/span_2] md:w-full md:min-w-[240px]">
                    <div className="flex items-start gap-3">
                      <SenderMark domain={r.domain} name={mask(r.displayName ?? r.domain)} />
                      <div className="min-w-0 flex-1">
                        <div className="font-semibold">{mask(r.displayName ?? r.domain)}</div>
                        <div className="font-mono text-[12px] text-muted [overflow-wrap:anywhere]">{r.domain}</div>
                        <div className="font-mono text-[12px] text-muted">last {when(r.lastSeenAt)}</div>
                        {/* Nothing in this cell widens the column. A long subject or domain once pushed the actions out of the panel, so the domain breaks anywhere and the subjects fill whatever width the column gets. */}
                        {r.sampleSubjects.length ? <div className="mt-1 w-0 min-w-full truncate text-[12.5px] text-muted" title={mask(r.sampleSubjects.join(" · "))}>{mask(r.sampleSubjects.slice(0, 2).join(" · "))}</div> : null}
                      </div>
                    </div>
                  </td>
                  <td className="text-right font-mono font-bold max-md:col-[2] max-md:row-[1]" data-unit="messages">{num(r.messages)}</td>
                  <td className="max-md:col-[2] max-md:row-[2] md:min-w-[110px]">
                    <span className="meter meter--quiet mt-2 max-md:hidden"><i style={{ width: `${Math.round(unreadRatio * 100)}%` }} /></span>
                    <div className="mt-1.5 text-[12.5px] text-muted max-md:mt-0 max-md:text-right"><span className="font-mono">{pct(unreadRatio)}</span> unread</div>
                  </td>
                  <td className="max-md:pt-2">
                    {r.judgment ? (
                      <Bars compact quiet max={1} rows={[
                        { label: "Disposable", value: r.judgment.safeToTrashOld, hint: pct(r.judgment.safeToTrashOld), strong: true },
                        { label: categoryName(r.judgment.category), value: r.judgment.categoryConfidence, hint: pct(r.judgment.categoryConfidence) },
                        { label: "Human", value: r.judgment.human, hint: pct(r.judgment.human) },
                        { label: "Records", value: r.judgment.transactional, hint: pct(r.judgment.transactional) },
                      ]} />
                    ) : <span className="text-[13px] text-muted">Not judged yet</span>}
                  </td>
                  <td className="md:min-w-[190px]">
                    <span className={`chip ${rec.cls}`}>{r.decision ? <Check size={12} aria-label="Decided" /> : null}{rec.text}</span>
                    <div className="mt-1.5 text-[12.5px] text-muted">{r.recommendation.reason}</div>
                  </td>
                  <td className="md:min-w-[300px] md:text-right">
                    <div className="flex flex-wrap gap-1.5 md:justify-end">
                      <button className="btn btn-sm" disabled={busy !== null} title="Never trash or archive this sender" onClick={() => decide(r.domain, "protect")}><Shield size={14} aria-hidden="true" />Protect</button>
                      <ConfirmButton className="btn btn-sm" armedClassName="btn-primary btn-sm" disabled={busy !== null} icon={<Trash2 size={14} aria-hidden="true" />} label="Trash Older" confirmLabel="Trash Older Than 30 Days" onConfirm={() => decide(r.domain, "trash-old", true)} />
                      <ConfirmButton className="btn btn-sm btn-danger" armedClassName="btn-danger btn-sm" disabled={busy !== null} icon={<Trash2 size={14} aria-hidden="true" />} label="Trash All" confirmLabel="Trash All from This Sender" onConfirm={() => decide(r.domain, "trash-all", true)} />
                      {mode === "all" ? <button className="btn btn-sm" disabled={busy !== null} title="Mark as a person, which labels their mail Personal and keeps it important" onClick={() => decide(r.domain, "family")}><UserRound size={14} aria-hidden="true" />Person</button> : null}
                      <select className="input h-8 w-auto py-0 text-[13px]" value="" disabled={busy !== null} aria-label={`File ${r.domain} as`} title="File this sender's mail with a Gmail filter"
                        onChange={(e) => void fileAs(r.domain, e.target.value)}>
                        <option value="">File as…</option>
                        {CATS.map((c) => <option key={c.id} value={c.id}>{c.label}{r.judgment?.category === c.id ? " · Jev" : ""}</option>)}
                      </select>
                      {unsub ? <a className="btn btn-sm" href={unsub} target="_blank" rel="noreferrer" title="Open the sender's unsubscribe page. Mailroom never unsubscribes for you.">Unsubscribe Page <ExternalLink size={14} aria-hidden="true" /></a> : null}
                    </div>
                  </td>
                </tr>
              );
            })}
            {!shown.length ? <tr><td colSpan={6} className="py-8 text-center text-[14px] text-muted">No senders match. Run a scan, or change the filter.</td></tr> : null}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export function ScanButton({ label = "Scan Senders" }: { label?: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  async function scan() {
    setBusy(true); setMsg(null);
    const res = await fetch("/api/senders/scan", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ days: 90, maxMessages: 1500 }) });
    const json = (await res.json()) as { messagesScanned?: number; senders?: number; judged?: number; estimatedCostUsd?: number; error?: string };
    setMsg(json.error ?? `Scanned ${num(json.messagesScanned ?? 0)} messages from ${json.senders} senders and judged ${json.judged} new ones for ${usd(json.estimatedCostUsd ?? 0)}.`);
    setBusy(false); router.refresh();
  }
  return (
    <div className="flex flex-wrap items-center gap-3">
      {msg ? <span className="text-[14px] text-muted">{msg}</span> : null}
      <button className="btn-primary" disabled={busy} onClick={scan}><RefreshCw size={16} className={busy ? "animate-spin" : ""} aria-hidden="true" />{busy ? "Scanning the Last 90 Days…" : label}</button>
    </div>
  );
}
