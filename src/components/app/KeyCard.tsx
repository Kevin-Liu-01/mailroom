"use client";
import { useState } from "react";
import { KeyRound, Loader2, Trash2 } from "lucide-react";
import type { KeySource } from "@/lib/ai/client";

/**
 * Bring your own TypeSafe key. Shows which key is in use (yours, or the house key on the owner account), takes a
 * new one after a live check against TypeSafe, and removes it. The key is stored encrypted and never shown again.
 */
export function KeyCard({ initial }: { initial: { hasKey: boolean; source: KeySource | null; last4: string | null } }) {
  const [state, setState] = useState(initial);
  const [value, setValue] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  async function save() {
    setBusy(true); setMsg(null);
    const res = await fetch("/api/key", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ key: value }) });
    const json = (await res.json()) as { ok?: boolean; last4?: string; error?: string };
    if (json.ok) { setState({ hasKey: true, source: "own", last4: json.last4 ?? null }); setValue(""); setMsg("Key saved, and Jev is on."); }
    else setMsg(json.error ?? "Could not save the key.");
    setBusy(false);
  }
  async function remove() {
    setBusy(true); setMsg(null);
    await fetch("/api/key", { method: "DELETE" });
    setState({ hasKey: false, source: null, last4: null }); setMsg("Key removed, so Jev is off and the rules still run.");
    setBusy(false);
  }

  return (
    <section className="panel space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-x-8 gap-y-3">
        <div className="flex min-w-0 flex-[1_1_320px] items-center gap-3">
          <span className="tile" aria-hidden="true"><KeyRound size={20} strokeWidth={2.2} aria-hidden="true" /></span>
          <div className="min-w-0">
            <h2 className="text-[18px] leading-tight">Your TypeSafe key</h2>
            <p className="mt-1.5 text-[14px] text-muted">
              {state.source === "own" ? <>Using your key ending in <span className="font-mono text-ink">{state.last4}</span>.</>
                : state.source === "house" ? "Using the house key on this account."
                : "Rules run without a key, and Jev starts when you add one."}
            </p>
          </div>
        </div>
        {state.source === "own" ? (
          <button type="button" className="btn btn-sm" disabled={busy} onClick={remove}><Trash2 size={14} aria-hidden="true" />Remove Key</button>
        ) : null}
      </div>
      {state.source !== "own" ? (
        <form className="space-y-2.5" onSubmit={(e) => { e.preventDefault(); void save(); }}>
          <div className="flex flex-wrap gap-2">
            <input className="input min-w-0 flex-[1_1_260px] font-mono text-[14px]" type="password" autoComplete="off" placeholder="Paste a TypeSafe API key" aria-label="TypeSafe API key" value={value} onChange={(e) => setValue(e.target.value)} />
            <button className="btn-primary" type="submit" disabled={busy || value.trim().length < 16}>{busy ? <Loader2 size={16} className="animate-spin" aria-hidden="true" /> : <KeyRound size={16} aria-hidden="true" />} Save Key</button>
          </div>
          <p className="text-[13px] text-muted">Get a key at <a href="https://typesafe.ai" target="_blank" rel="noreferrer" className="text-ink underline">typesafe.ai</a>. Jev bills your account about $0.042 per million tokens, so a daily run on a big mailbox costs a fraction of a cent. Mailroom stores the key encrypted and never shows it again.</p>
        </form>
      ) : null}
      {msg ? <p className="text-[14px] text-muted">{msg}</p> : null}
    </section>
  );
}
