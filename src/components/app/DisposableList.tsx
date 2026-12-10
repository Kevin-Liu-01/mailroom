"use client";
import { useMask } from "@/components/app/Privacy";
import { ConfirmButton } from "@/components/Confirm";
import { Meter } from "@/components/app/Bits";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { ExternalLink, Trash2, Undo2 } from "lucide-react";
import { when } from "@/lib/format";
import { categoryName } from "@/lib/policy/schema";

type Item = { id: string; threadId: string | null; from: string | null; subject: string | null; receivedAt: string | null; category: string; disposable: number };

export function DisposableList({ items }: { items: Item[] }) {
  const mask = useMask();
  const router = useRouter();
  const [selected, setSelected] = useState<Set<string>>(new Set(items.map((i) => i.id)));
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [lastRun, setLastRun] = useState<string | null>(null);
  function toggle(id: string) { const n = new Set(selected); if (n.has(id)) n.delete(id); else n.add(id); setSelected(n); }
  async function trash() {
    const ids = items.filter((i) => selected.has(i.id)).map((i) => i.id);
    if (!ids.length) return;
    setBusy(true);
    const res = await fetch("/api/messages/modify", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ids, action: "trash" }) });
    const json = (await res.json()) as { runId?: string; messages?: number; error?: string };
    setMsg(json.error ?? `Trashed ${json.messages} messages.`); setLastRun(json.runId ?? null); setBusy(false); router.refresh();
  }
  async function undo() { if (!lastRun) return; await fetch(`/api/runs/${lastRun}/undo`, { method: "POST" }); setLastRun(null); setMsg("Undone."); router.refresh(); }
  if (!items.length) return <p className="panel text-[15px] text-muted">Nothing is judged disposable yet. This list fills in after the first run.</p>;
  const pad = "px-[clamp(14px,2vw,24px)]";
  return (
    <div className="panel-flush">
      <div className={`flex flex-wrap items-center gap-x-3 gap-y-2 border-b border-line py-3 text-[14px] ${pad}`}>
        <label className="flex h-8 items-center gap-2"><input type="checkbox" checked={selected.size === items.length} onChange={() => setSelected(selected.size === items.length ? new Set() : new Set(items.map((i) => i.id)))} /> {selected.size} selected</label>
        <ConfirmButton className="btn btn-sm btn-danger" armedClassName="btn-danger btn-sm" disabled={busy || !selected.size} busy={busy} busyLabel="Trashing…" icon={<Trash2 size={14} aria-hidden="true" />} label="Trash Selected" confirmLabel={`Trash ${selected.size}`} message="Gmail keeps them in Trash for 30 days, and Undo brings them back." onConfirm={trash} />
        <span className="ml-auto text-[13.5px] text-muted">{msg}</span>
        {lastRun ? <button className="btn btn-sm" onClick={undo}><Undo2 size={14} aria-hidden="true" />Undo</button> : null}
      </div>
      <ul className="rows list-none p-0">
        {items.map((i) => (
          <li key={i.id} className={`flex items-start gap-3 py-3 text-[14px] ${pad}`}>
            <input type="checkbox" className="mt-1" checked={selected.has(i.id)} onChange={() => toggle(i.id)} aria-label={`Select ${mask(i.subject) || "this message"}`} />
            <div className="min-w-0 flex-1">
              <div className="flex min-w-0 flex-wrap items-baseline gap-x-2"><span className="truncate font-medium">{mask(i.subject) || "(no subject)"}</span><span className="truncate text-[13px] text-muted">{mask(i.from)}</span><span className="ml-auto font-mono text-[12px] text-muted">{i.receivedAt ? when(i.receivedAt) : ""}</span></div>
              <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1.5"><span className="chip">{categoryName(i.category)}</span><Meter value={i.disposable} label="Disposable" strong />{i.threadId ? <a className="ml-auto inline-flex items-center gap-1 text-[13px] text-muted no-underline hover:text-ink" href={`https://mail.google.com/mail/u/0/#all/${i.threadId}`} target="_blank" rel="noreferrer">Open <ExternalLink size={14} aria-hidden="true" /></a> : null}</div>
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}
