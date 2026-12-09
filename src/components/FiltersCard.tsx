"use client";
import { useMask } from "@/components/app/Privacy";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { ArrowRight, ChevronDown, Filter, Loader2, RefreshCw, Shuffle } from "lucide-react";
import { ConfirmButton } from "@/components/Confirm";
import { num } from "@/lib/format";

type Item = { id: string; labels: string[]; senders: string; reason?: string };
type Status = { manage: boolean; managed: number; wanted: number; toCreate: number; toRemove: number; adoptable: Item[]; kept: Item[]; conflicts: { sender: string }[]; error?: string };
type Sampled = { label: string; messages: number; samples?: { from: string; subject: string }[] };
type Reconcile = { runId: string | null; days: number; added: { label: string; messages: number }[]; removed: (Sampled & { to?: { route: string; messages: number }[] })[]; ambiguous?: Sampled[]; error?: string };

const preview = (s: string) => {
  const parts = s.split(/\s+OR\s+/i);
  return parts.length > 4 ? `${parts.slice(0, 4).join(", ")} and ${parts.length - 4} more` : parts.join(", ");
};

/**
 * Gmail's side of filing: whether the filters match the routes, which of your own filters can become routes, and
 * filing existing mail the way the routes would today. Every action here is a run with a receipt and an Undo.
 */
export function FiltersCard({ refreshKey, onPolicyChanged }: { refreshKey: number; onPolicyChanged: () => void }) {
  const mask = useMask();
  const [status, setStatus] = useState<Status | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [msg, setMsg] = useState<{ text: string; runId?: string | null } | null>(null);
  const [days, setDays] = useState(90);
  const [plan, setPlan] = useState<Reconcile | null>(null);

  const load = useCallback(() => fetch("/api/filters").then((r) => r.json()).then((d: Status) => setStatus(d)), []);
  useEffect(() => {
    let live = true;
    fetch("/api/filters").then((r) => r.json()).then((d: Status) => { if (live) setStatus(d); });
    return () => { live = false; };
  }, [refreshKey]);

  async function post<T>(path: string, body?: unknown): Promise<T & { error?: string }> {
    const res = await fetch(path, { method: "POST", headers: { "Content-Type": "application/json" }, body: body ? JSON.stringify(body) : undefined });
    return (await res.json()) as T & { error?: string };
  }
  async function sync() {
    setBusy("sync"); setMsg(null);
    const r = await post<{ runId: string | null; created: number; deleted: number }>("/api/filters/sync");
    setMsg(r.error ? { text: r.error } : { text: r.runId ? `Created ${r.created} filters, removed ${r.deleted}.` : "Gmail already matches your routes.", runId: r.runId });
    setBusy(null); void load();
  }
  async function adopt() {
    setBusy("adopt"); setMsg(null);
    const r = await post<{ runId: string | null; adopted: number; created: number; deleted: number; kept: number }>("/api/filters/adopt");
    setMsg(r.error ? { text: r.error } : { text: `Adopted ${r.adopted} filters as routes. Gmail now has ${r.created} new filters and ${r.deleted} fewer old ones.`, runId: r.runId });
    setBusy(null); onPolicyChanged(); void load();
  }
  async function reconcile(apply: boolean) {
    setBusy(apply ? "apply" : "preview"); setMsg(null);
    const r = await post<Reconcile>("/api/filters/reconcile", { days, apply });
    if (r.error) setMsg({ text: r.error });
    else if (apply) { setPlan(null); setMsg({ text: `Added ${num(r.added.reduce((a, b) => a + b.messages, 0))} labels and removed ${num(r.removed.reduce((a, b) => a + b.messages, 0))}.`, runId: r.runId }); }
    else setPlan(r);
    setBusy(null);
  }

  if (!status) return <section className="panel flex items-center gap-2 text-[15px] text-muted"><Loader2 size={15} className="animate-spin" aria-hidden="true" /> Reading your Gmail filters…</section>;
  if (status.error) return <section className="panel text-[15px] text-muted">{status.error}</section>;
  if (!status.manage) return <section className="panel flex items-center gap-3"><span className="tile" aria-hidden="true"><Filter size={20} strokeWidth={2.2} aria-hidden="true" /></span><div className="min-w-0 space-y-1.5"><h2 className="text-[18px] leading-tight">Gmail filters</h2><p className="text-[14px] text-muted">Mailroom is not managing your Gmail filters. Turn management on in Filing to apply your saved routes.</p></div></section>;
  const drift = status.toCreate + status.toRemove;
  const planTotal = plan ? plan.added.reduce((a, b) => a + b.messages, 0) + plan.removed.reduce((a, b) => a + b.messages, 0) : 0;

  return (
    <section className="panel space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-3">
          <span className="tile" aria-hidden="true"><Filter size={20} strokeWidth={2.2} aria-hidden="true" /></span>
          <div className="min-w-0">
            <h2 className="text-[18px] leading-tight">Gmail filters</h2>
            <p className="mt-1.5 text-[14px] text-muted">
              {drift ? `${num(status.managed)} of ${num(status.wanted)} in place · ${status.toCreate} to create, ${status.toRemove} to remove` : `All ${num(status.wanted)} in place`}
              {status.kept.length ? ` · ${status.kept.length} of yours left alone` : ""}
            </p>
          </div>
        </div>
        {drift ? <button type="button" className="btn btn-sm" disabled={busy !== null} onClick={sync}>{busy === "sync" ? <Loader2 size={14} className="animate-spin" aria-hidden="true" /> : <RefreshCw size={14} aria-hidden="true" />} Sync Now</button> : null}
      </div>

      {status.adoptable.length ? (
        <div className="space-y-3 border-t border-line pt-5">
          <p className="text-[15px] font-semibold">{status.adoptable.length} of your own filters can become routes</p>
          <p className="text-[14px] text-muted">Adopting them lets one system own filing, so a policy change reaches every sender and Undo covers it.</p>
          <ul className="list-none space-y-1 p-0 text-[14px]">
            {status.adoptable.map((a) => <li key={a.id} className="flex flex-wrap gap-x-2"><span className="font-medium">{a.labels.filter((l) => !/^[A-Z_]+$/.test(l)).join(", ")}</span><span className="min-w-0 truncate font-mono text-[12.5px] text-muted">{mask(preview(a.senders))}</span></li>)}
          </ul>
          <ConfirmButton className="btn-primary btn-sm" armedClassName="btn-danger btn-sm" label={`Adopt ${status.adoptable.length} Filters`} confirmLabel="Adopt Them" message="Mailroom creates its filters before it removes these. One Undo puts everything back." onConfirm={adopt} busy={busy === "adopt"} busyLabel="Adopting…" disabled={busy !== null} icon={<Shuffle size={14} aria-hidden="true" />} />
        </div>
      ) : null}

      {status.kept.length ? (
        <details className="group border-t border-line pt-5">
          <summary className="flex cursor-pointer list-none items-center gap-2 text-[14px] text-muted hover:text-ink">{status.kept.length} of your filters do more than file mail, so Mailroom leaves them alone <ChevronDown size={14} className="transition-transform group-open:rotate-180" aria-hidden="true" /></summary>
          <ul className="mt-3 list-none space-y-1 p-0 text-[14px]">
            {status.kept.map((k) => <li key={k.id}><span className="font-medium">{k.labels.join(", ") || "No label"}</span> <span className="text-muted">· {k.reason}</span></li>)}
          </ul>
        </details>
      ) : null}

      <div className="space-y-3 border-t border-line pt-5">
        <p className="text-[15px] font-semibold">File existing mail</p>
        <p className="max-w-[80ch] text-[14px] text-muted">Filters only see new mail, so this files recent mail the way your routes would today. It adds missing labels and removes a label only where a filter Mailroom replaced could have put it. Labels you or Jev applied stay, and mail older than a category&apos;s trash age is never filed into it.</p>
        <div className="flex flex-wrap items-center gap-2">
          <label className="flex items-center gap-2 text-[14px]">Last
            <select className="input h-8 w-auto text-[13.5px]" value={days} onChange={(e) => { setDays(Number(e.target.value)); setPlan(null); }}>
              {[30, 90, 180, 365].map((d) => <option key={d} value={d}>{d} days</option>)}
            </select>
          </label>
          <button type="button" className="btn btn-sm" disabled={busy !== null} onClick={() => reconcile(false)}>{busy === "preview" ? <Loader2 size={13} className="animate-spin" aria-hidden="true" /> : null} Preview</button>
          {plan && planTotal ? <ConfirmButton className="btn-primary btn-sm" armedClassName="btn-danger btn-sm" label={`Apply ${num(planTotal)} Changes`} confirmLabel="Apply" message="Mailroom records this as a run, and Undo reverses every label." onConfirm={() => reconcile(true)} busy={busy === "apply"} busyLabel="Filing…" disabled={busy !== null} /> : null}
        </div>
        {plan ? (
          planTotal ? (
            <div className="grid grid-cols-1 gap-x-10 gap-y-4 text-[14px] sm:grid-cols-2">
              <div><p className="mb-1.5 text-muted">Labels to add</p><ul className="list-none space-y-1 p-0 font-mono text-[12.5px]">{plan.added.map((a) => <li key={a.label}>+ {a.label} <span className="text-muted">· {num(a.messages)}</span></li>)}{plan.added.length ? null : <li className="text-muted">none</li>}</ul></div>
              <div><p className="mb-1.5 text-muted">Labels to remove</p><ul className="list-none space-y-1 p-0 font-mono text-[12.5px]">{plan.removed.map((a) => (
                <li key={a.label}>− {a.label} <span className="text-muted">· {num(a.messages)}</span>
                  {a.samples?.length ? <span className="block truncate font-sans text-[12.5px] text-muted" title={mask(a.samples.map((s) => `${s.from}: ${s.subject}`).join("\n"))}>e.g. {mask(a.samples.map((s) => s.from).join(", "))}</span> : null}
                  {a.to?.length ? (
                    <details className="font-sans text-[12.5px] text-muted">
                      <summary className="cursor-pointer">Where it goes now</summary>
                      <ul className="mt-1 list-none space-y-0.5 p-0">{a.to.map((x) => <li key={x.route} className="truncate" title={x.route}><span className="font-mono">{num(x.messages)}</span> · {x.route}</li>)}</ul>
                    </details>
                  ) : null}
                </li>
              ))}{plan.removed.length ? null : <li className="text-muted">none</li>}</ul></div>
            </div>
          ) : <p className="text-[14px] text-muted">The last {plan.days} days already match your routes.</p>
        ) : null}
        {plan?.ambiguous?.length ? (
          <p className="text-[13px] text-muted">
            These stay as they are because their route names the sender but not the subject: {mask(plan.ambiguous.map((a) => `${a.label} ${num(a.messages)}${a.samples?.length ? ` (e.g. ${a.samples[0].from}: ${a.samples[0].subject})` : ""}`).join("; "))}. Search for them to file them by hand.
          </p>
        ) : null}
      </div>

      {msg ? (
        <p className="flex flex-wrap items-center gap-2 text-[14px]">{msg.text}
          {msg.runId ? <Link href={`/app/runs/${msg.runId}`} className="inline-flex items-center gap-1 underline">Receipt <ArrowRight size={14} aria-hidden="true" /></Link> : null}
        </p>
      ) : null}
    </section>
  );
}
