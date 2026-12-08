"use client";
import { useMask } from "@/components/app/Privacy";
import { ConfirmButton } from "@/components/Confirm";
import { Meter } from "@/components/app/Bits";
import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Check, ExternalLink, RefreshCw, Shield, Trash2, Undo2, UserRound } from "lucide-react";
import type { SenderDecision, SenderJudgment } from "@/db/schema";
import { num, pct, usd, when } from "@/lib/format";
import { CATEGORIES } from "@/lib/policy/schema";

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
  "trash-all": { text: "Could trash all", cls: "chip--warn" },
  "trash-old": { text: "Could trash after 30 days", cls: "chip--warn" },
  protect: { text: "Protect", cls: "chip--accent" },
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

  const shown = useMemo(() => rows.filter((r) => (filter === "all" ? (mode === "trash" ? r.recommendation.rec.startsWith("trash") || r.decision?.startsWith("trash") : true) : r.recommendation.rec === filter)).filter((r) => !query || `${r.domain} ${r.displayName ?? ""}`.toLowerCase().includes(query.toLowerCase())), [rows, filter, query, mode]);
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
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        <div className="flex flex-wrap gap-1.5">
          {(["all", "trash-all", "trash-old", "protect", "keep"] as const).map((f) => (
            <button key={f} type="button" className={`chip ${filter === f ? "chip--accent" : ""}`} onClick={() => setFilter(f)}>{f === "all" ? (mode === "trash" ? "Recommended" : "All Senders") : FILTER_LABEL[f]} {f === "all" ? shown.length : rows.filter((r) => r.recommendation.rec === f).length}</button>
          ))}
        </div>
        <input className="input ml-auto max-w-xs" style={{ minHeight: 36 }} placeholder="Filter senders" value={query} onChange={(e) => setQuery(e.target.value)} />
        {mode === "trash" ? <span className="text-xs text-muted">The recommended senders sent {num(reclaimable)} messages. Nothing changes until you pick an action.</span> : null}
      </div>
      <div className="flex min-h-5 items-center gap-2 text-xs text-muted">{msg ? <span className="flex items-center gap-1"><Check size={13} /> {msg}</span> : null}{lastRun ? <button className="btn btn-sm" onClick={undo}><Undo2 size={13} /> Undo</button> : null}</div>
      <div className="card overflow-x-auto p-0">
        <table className="table">
          <thead><tr><th>Sender</th><th className="text-right">Messages</th><th>Unread</th><th>Jev</th><th>Recommendation</th><th></th></tr></thead>
          <tbody>
            {shown.map((r) => {
              const rec = REC_LABEL[r.recommendation.rec];
              const unsub = unsubscribeUrl(r.listUnsubscribe);
              const unreadRatio = r.messages ? r.unread / r.messages : 0;
              return (
                <tr key={r.domain}>
                  <td>
                    <div className="font-semibold">{mask(r.displayName ?? r.domain)}</div>
                    <div className="mono text-[12px] text-muted">{r.domain} · last {when(r.lastSeenAt)}</div>
                    {r.sampleSubjects.length ? <div className="mt-1 max-w-md truncate text-[12px] text-muted" title={mask(r.sampleSubjects.join(" · "))}>{mask(r.sampleSubjects.slice(0, 2).join(" · "))}</div> : null}
                  </td>
                  <td className="text-right font-semibold">{num(r.messages)}</td>
                  <td style={{ minWidth: 110 }}>
                    <div className="meter"><i style={{ width: `${Math.round(unreadRatio * 100)}%` }} /></div>
                    <div className="text-[12px] text-muted">{pct(unreadRatio)} unread</div>
                  </td>
                  <td className="text-[12px] text-muted" style={{ minWidth: 150 }}>
                    {r.judgment ? (
                      <div className="grid gap-1">
                        <Meter value={r.judgment.categoryConfidence} label={r.judgment.category} width={50} />
                        <Meter value={r.judgment.safeToTrashOld} label="Disposable" strong width={50} />
                        <Meter value={r.judgment.human} label="Human" width={50} />
                        <Meter value={r.judgment.transactional} label="Records" width={50} />
                      </div>
                    ) : "Not judged yet"}
                  </td>
                  <td style={{ minWidth: 170 }}>
                    <span className={`chip ${rec.cls}`}>{r.decision ? <Check size={12} /> : null} {rec.text}</span>
                    <div className="mt-1 text-[12px] text-muted">{r.recommendation.reason}</div>
                  </td>
                  <td className="whitespace-nowrap text-right">
                    <div className="flex flex-wrap justify-end gap-1">
                      {r.recommendation.rec !== "protect" || r.decision ? null : null}
                      <button className="btn btn-sm" disabled={busy !== null} title="Never trash or archive this sender" onClick={() => decide(r.domain, "protect")}><Shield size={13} /></button>
                      <ConfirmButton className="btn btn-sm" armedClassName="btn-primary btn-sm" disabled={busy !== null} label={<>30d <Trash2 size={13} /></>} confirmLabel="Trash Older Than 30 Days" onConfirm={() => decide(r.domain, "trash-old", true)} />
                      <ConfirmButton className="btn btn-sm btn-danger" armedClassName="btn-danger btn-sm" disabled={busy !== null} label={<>All <Trash2 size={13} /></>} confirmLabel="Trash All from This Sender" onConfirm={() => decide(r.domain, "trash-all", true)} />
                      {mode === "all" ? <button className="btn btn-sm" disabled={busy !== null} title="Mark as a person, which labels their mail Personal and keeps it important" onClick={() => decide(r.domain, "family")}><UserRound size={13} /></button> : null}
                      <select className="input btn-sm w-auto py-0 text-[12.5px]" style={{ minHeight: 32 }} value="" disabled={busy !== null} aria-label={`File ${r.domain} as`} title="File this sender's mail with a Gmail filter"
                        onChange={(e) => void fileAs(r.domain, e.target.value)}>
                        <option value="">File as…</option>
                        {CATS.map((c) => <option key={c.id} value={c.id}>{c.label}{r.judgment?.category === c.id ? " · Jev" : ""}</option>)}
                      </select>
                      {unsub ? <a className="btn btn-sm" href={unsub} target="_blank" rel="noreferrer" title="Open the sender's unsubscribe page. Mailroom never unsubscribes for you."><ExternalLink size={13} /></a> : null}
                    </div>
                  </td>
                </tr>
              );
            })}
            {!shown.length ? <tr><td colSpan={6} className="text-center text-sm text-muted">No senders match. Run a scan, or change the filter.</td></tr> : null}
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
    <div className="flex flex-wrap items-center gap-2">
      <button className="btn-primary" disabled={busy} onClick={scan}><RefreshCw size={15} className={busy ? "animate-spin" : ""} /> {busy ? "Scanning the Last 90 Days…" : label}</button>
      {msg ? <span className="text-sm text-muted">{msg}</span> : null}
    </div>
  );
}
