"use client";
import { useHideEmails, useMask } from "@/components/app/Privacy";
import { MASK, maskEmails } from "@/lib/privacy";
import { ConfirmButton } from "@/components/Confirm";
import { Bars, Meter } from "@/components/app/Bits";
import { SenderMark } from "@/components/app/SenderMark";
import { DitherField } from "@/components/app/DitherField";
import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Archive, ArrowDownUp, Bookmark, Check, ChevronDown, ExternalLink, Inbox, MailOpen, ScanSearch, Star, Tag, Trash2, Undo2 } from "lucide-react";
import type { CompiledQuery } from "@/lib/search/compile";
import type { Signals } from "@/lib/search/rerank";
import { num, pct, usd, when } from "@/lib/format";

type Result = {
  threadId: string; ids: string[]; matched: number; total: number | null; lastFromMe: boolean | null; participants: string[];
  from: string; subject: string; date: string | null; snippet: string; unread: number; latestUnread: boolean; starred: boolean; inInbox: boolean; labels: string[]; signals: Signals | null;
};
type Numbers = { total: number; capped: boolean; sampled: number; threads: number; unread: number; senders: { domain: string; count: number }[]; labels: { label: string; count: number }[] };
type Distribution = { signal: keyof Signals; likely: number; unsure: number; unlikely: number } | null;
type Response = { compiled: CompiledQuery | null; gmail: string; total: number; numbers?: Numbers; distribution?: Distribution; readState?: { unseen: number; seen: number }; primary?: keyof Signals | null; results: Result[]; dropped: number; excluded?: number; cost: { inputTokens: number; requests?: number; usd: number }; model?: string | null; notice?: string | null; error?: string };

const SIGNAL_LABEL: Record<keyof Signals, string> = { relevance: "relevant", needsReply: "needs my reply", waiting: "waiting on them", human: "human", disposable: "disposable", urgency: "urgent" };
const SIGNAL_ORDER: (keyof Signals)[] = ["needsReply", "waiting", "relevance", "urgency", "human", "disposable"];

function sender(from: string, hidden = false): { name: string; domain: string } {
  const email = from.match(/<([^>]+)>/)?.[1] ?? from.trim();
  const display = from.replace(/<[^>]+>/, "").replace(/["']/g, "").trim();
  // With no display name the name is the address's local part, which hiding must cover too.
  const name = hidden ? (display ? maskEmails(display) : MASK) : display || email.split("@")[0];
  return { name, domain: email.split("@")[1]?.toLowerCase() ?? "" };
}

/** How Jev read the question: every choice with its confidence, every leftover word with its role. */
function Reading({ c }: { c: CompiledQuery }) {
  const j = c.jev;
  const mask = useMask();
  return (
    <details className="group border-t border-line pt-4">
      <summary className="flex cursor-pointer list-none items-center gap-2 text-[14px] text-muted hover:text-ink">
        <ScanSearch size={15} aria-hidden="true" />How Jev read it <ChevronDown size={15} className="transition-transform group-open:rotate-180" aria-hidden="true" />
      </summary>
      <div className="mt-5 grid grid-cols-1 gap-x-10 gap-y-7 text-[14px] sm:grid-cols-2 lg:grid-cols-[minmax(0,1fr)_minmax(0,0.8fr)_minmax(0,1.2fr)_minmax(0,1fr)]">
        <div className="min-w-0">
          <p className="mb-2.5 font-semibold">Category <span className="font-normal text-muted">· confidence {pct(j.category.confidence)}</span></p>
          <Bars rows={j.category.probabilities.map((p) => ({ label: p.label, value: p.p, hint: pct(p.p) }))} max={1} />
        </div>
        <div className="min-w-0 space-y-2.5">
          <p className=""><span className="font-semibold">When</span> <span className="text-muted">{j.timeWindow.choice.replace(/_/g, " ")}{j.timeWindow.source === "ai" ? ` · ${pct(j.timeWindow.confidence)}` : j.timeWindow.source === "rule" ? " · from your words" : ""}</span></p>
          {j.sender ? <p className=""><span className="font-semibold">Sender</span> <span className="text-muted">{mask(j.sender.choice)} · {pct(j.sender.confidence)}</span></p> : null}
          {j.terms.length ? (
            <div>
              <p className="font-semibold">Leftover words</p>
              <div className="mt-1.5 flex flex-wrap gap-1.5">{j.terms.map((t) => <span key={t.term} className={`chip ${t.role === "kind" ? "" : "text-ink"}`} title={`${t.role} · ${pct(t.confidence)}`}>{mask(t.term)} · {t.role} {pct(t.confidence)}</span>)}</div>
            </div>
          ) : null}
        </div>
        <div className="min-w-0">
          <p className="mb-2.5 font-semibold">Intent</p>
          <Bars quiet max={1} rows={([["Wants what I owe", j.intents.reply], ["Wants what they owe", j.intents.waiting], ["Humans only", j.intents.people], ["Wants a count", j.intents.count]] as const).map(([label, value]) => ({ label, value, hint: pct(value) }))} />
        </div>
        <div className="min-w-0 text-muted">
          <p className="font-semibold text-ink">What code decides</p>
          <p className="mt-1.5 leading-snug">Words you typed always win over the model. Gmail says who spoke last in a thread, so Jev never guesses it. Results below 12% on the main signal are left out.</p>
          {c.model ? <p className="mt-1.5 font-mono text-[12.5px]">model {c.model}</p> : null}
        </div>
      </div>
    </details>
  );
}

const QUIET = "color-mix(in srgb, var(--ink) 38%, transparent)";
const FAINT = "color-mix(in srgb, var(--ink) 12%, transparent)";
const pad = "px-[clamp(14px,2vw,24px)]";

export function SearchResults({ q }: { q: string }) {
  const hidden = useHideEmails();
  const mask = useMask();
  const router = useRouter();
  const [data, setData] = useState<Response | null>(null);
  const [loading, setLoading] = useState(false);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [msg, setMsg] = useState<string | null>(null);
  const [lastRun, setLastRun] = useState<string | null>(null);
  const [rawMode, setRawMode] = useState(false);
  const [raw, setRaw] = useState("");
  const [labelName, setLabelName] = useState("");
  const [sort, setSort] = useState<"jev" | "newest">("jev");
  const [onlyLikely, setOnlyLikely] = useState(false);
  const [readFilter, setReadFilter] = useState<"all" | "unread" | "read">("all");
  const [naming, setNaming] = useState(false);
  const [name, setName] = useState("");

  async function run(body: { q?: string; gmail?: string }) {
    setLoading(true); setMsg(null); setSelected(new Set());
    let json: Response;
    try {
      // One quiet retry: a cold database connection or a Jev hiccup should not surface as an error.
      let res = await fetch("/api/search", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ...body, limit: 60 }) });
      if (res.status >= 500) {
        await new Promise((r) => setTimeout(r, 1200));
        res = await fetch("/api/search", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ...body, limit: 60 }) });
      }
      json = (await res.json().catch(() => ({}))) as Response;
      if (!res.ok && !json.error) json = { ...json, error: `Search failed (${res.status}).` };
    } catch (err) {
      json = { compiled: null, gmail: "", total: 0, results: [], dropped: 0, cost: { inputTokens: 0, usd: 0 }, error: err instanceof Error ? err.message : "Search failed." };
    }
    setData(json); setRaw(json.gmail ?? ""); setLoading(false);
  }
  useEffect(() => {
    if (!q) return;
    const t = setTimeout(() => { void run({ q }); }, 0);
    return () => clearTimeout(t);
  }, [q]);

  const primary = data?.primary ?? null;
  const results = useMemo(() => {
    let rows = data?.results ?? [];
    if (onlyLikely && primary) rows = rows.filter((r) => (r.signals?.[primary] ?? 0) >= 0.7);
    if (readFilter === "unread") rows = rows.filter((r) => r.latestUnread);
    if (readFilter === "read") rows = rows.filter((r) => !r.latestUnread);
    if (sort === "newest") rows = [...rows].sort((a, b) => (b.date ?? "").localeCompare(a.date ?? ""));
    return rows;
  }, [data, onlyLikely, primary, sort, readFilter]);
  const allSelected = useMemo(() => results.length > 0 && results.every((r) => selected.has(r.threadId)), [results, selected]);
  function toggleAll() { setSelected(allSelected ? new Set() : new Set(results.map((r) => r.threadId))); }
  function toggle(id: string) { const n = new Set(selected); if (n.has(id)) n.delete(id); else n.add(id); setSelected(n); }
  const selectedMessageIds = useMemo(() => results.filter((r) => selected.has(r.threadId)).flatMap((r) => r.ids), [results, selected]);

  async function act(action: string, label?: string) {
    const ids = selectedMessageIds;
    if (!ids.length) return;
    setLoading(true);
    const res = await fetch("/api/messages/modify", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ids, action, label }) });
    const json = (await res.json()) as { runId?: string; messages?: number; error?: string };
    if (json.error) setMsg(json.error);
    else { setMsg(`${action === "trash" ? "Trashed" : action === "archive" ? "Archived" : action === "label" ? "Labeled" : "Updated"} ${json.messages} messages.`); setLastRun(json.runId ?? null); }
    setLoading(false);
    await run(rawMode ? { gmail: raw } : { q });
    router.refresh();
  }
  async function undo() {
    if (!lastRun) return;
    setLoading(true);
    await fetch(`/api/runs/${lastRun}/undo`, { method: "POST" });
    setLastRun(null); setMsg("Undone.");
    await run(rawMode ? { gmail: raw } : { q });
  }
  async function save() {
    if (!data?.gmail) return;
    const trimmed = name.trim();
    if (!trimmed) return;
    await fetch("/api/searches", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ name: trimmed, naturalQuery: q, gmailQuery: data.gmail }) });
    setNaming(false); setMsg("Saved."); router.refresh();
  }

  const n = data?.numbers;
  const countMode = Boolean(data?.compiled?.count);
  const aggregate = Boolean(data?.compiled?.intents?.aggregate);
  const dist = data?.distribution ?? null;
  const errorText = data?.error ? (data.error.includes("refresh token") || data.error.includes("access token") ? "Gmail is not connected for this account. Reconnect from the dashboard." : data.error) : null;
  const shownThreads = data?.results?.length ?? 0;

  return (
    <div className="space-y-4">
      {/* From the first paint until the first answer: the summary panel's room, held by the dot screen at work. */}
      {!data ? <DitherField label="Searching Gmail and ranking with Jev…" className="h-[clamp(240px,24vw,320px)]" /> : null}
      {errorText ? <p className="panel text-[15px] font-semibold">{errorText}</p> : null}
      {data?.notice && !errorText ? <p className="panel text-[15px] text-muted">{data.notice}</p> : null}

      {data && !errorText ? (
        <div className="panel space-y-6">
          <div className="flex flex-wrap items-end gap-x-12 gap-y-6">
            <div>
              <div className="num text-[clamp(44px,5vw,72px)] leading-none">{countMode ? `${num(data.total)}${n?.capped ? "+" : ""}` : num(shownThreads)}</div>
              <p className="mt-2.5 text-[14px] text-muted">
                {countMode ? "messages match" : `conversations · ${num(data.total)}${n?.capped ? "+" : ""} messages match`}
                {data.readState && !countMode ? ` · ${num(data.readState.unseen)} you haven't opened, ${num(data.readState.seen)} you have` : n && countMode ? ` · ${num(n.unread)} unread of ${num(n.sampled)} read` : ""}
                {data.excluded ? ` · ${num(data.excluded)} left out because you spoke last` : ""}
              </p>
            </div>
            {dist ? (
              <div className="min-w-0 max-w-sm flex-[1_1_220px]">
                <p className="text-[14px] text-muted">{SIGNAL_LABEL[dist.signal]}</p>
                <div className="mt-2.5 flex h-2 gap-[2px] overflow-hidden rounded-full" title={`likely ${dist.likely} · unsure ${dist.unsure} · unlikely ${dist.unlikely}`}>
                  {([[dist.likely, "var(--ink)"], [dist.unsure, QUIET], [dist.unlikely, FAINT]] as const).map(([v, bg], i) => (v ? <i key={i} className="block h-full" style={{ flexGrow: v, background: bg }} /> : null))}
                </div>
                <ul className="mt-2.5 flex list-none flex-wrap gap-x-4 gap-y-1 p-0 text-[13px] text-muted">
                  {([["likely", dist.likely, "var(--ink)"], ["unsure", dist.unsure, QUIET], ["unlikely", dist.unlikely, FAINT]] as const).map(([name, v, bg]) => (
                    <li key={name} className="inline-flex items-center gap-1.5"><i className="inline-block size-2.5 rounded-[3px]" style={{ background: bg }} /><span className="font-mono text-ink">{v}</span> {name}</li>
                  ))}
                </ul>
              </div>
            ) : null}
            {n?.senders.length && (countMode || aggregate) ? (
              <div className="min-w-[260px] flex-1">
                <p className="mb-2.5 text-[14px] text-muted">Top senders in the {num(n.sampled)} read</p>
                <Bars rows={n.senders.slice(0, aggregate ? 8 : 5).map((s) => ({ label: s.domain, value: s.count }))} />
              </div>
            ) : n?.senders.length ? (
              <div className="min-w-0">
                <p className="text-[14px] text-muted">Top senders</p>
                <div className="mt-2 flex flex-wrap gap-1.5">{n.senders.slice(0, 6).map((s) => <span key={s.domain} className="chip">{s.domain} <b className="font-mono text-ink">{s.count}</b></span>)}</div>
              </div>
            ) : null}
            {n?.labels.length ? (
              <div className="min-w-0">
                <p className="text-[14px] text-muted">Labels</p>
                <div className="mt-2 flex flex-wrap gap-1.5">{n.labels.slice(0, 6).map((l) => <span key={l.label} className="chip">{l.label} <b className="font-mono text-ink">{l.count}</b></span>)}</div>
              </div>
            ) : null}
          </div>

          {data.compiled ? (
            <div className="flex flex-wrap items-center gap-1.5 border-t border-line pt-5 text-[14px]">
              <span className="mr-1.5 text-muted">Understood as</span>
              {data.compiled.parts.length ? data.compiled.parts.map((p, i) => (
                <span key={i} className={`chip h-7 px-2.5 text-[13px] ${p.source === "ai" ? "" : "text-ink"}`} title={p.source === "ai" ? `Jev · ${p.confidence !== undefined ? pct(p.confidence) : ""}` : "from your words"}>
                  {p.label}: {p.value}{p.source === "ai" && p.confidence !== undefined ? <span className="font-mono text-[12px]">{pct(p.confidence)}</span> : null}
                </span>
              )) : <span className="chip h-7 px-2.5 text-[13px] text-ink">Everything</span>}
            </div>
          ) : null}
          <div className="flex flex-wrap items-center gap-2 text-[14px]">
            <span className="mr-1.5 text-muted">Gmail</span>
            {rawMode ? (
              <form className="flex min-w-0 flex-[1_1_320px] flex-wrap gap-2" onSubmit={(e) => { e.preventDefault(); run({ gmail: raw }); }}>
                <input className="input h-8 min-w-0 flex-[1_1_240px] font-mono text-[13px]" value={raw} onChange={(e) => setRaw(e.target.value)} aria-label="Gmail query" />
                <button className="btn btn-sm" type="submit">Run</button>
                <button className="btn btn-sm" type="button" onClick={() => { setRawMode(false); run({ q }); }}>Back</button>
              </form>
            ) : (
              <>
                <code className="min-w-0 max-w-full break-all rounded-[6px] bg-panel px-2.5 py-1.5 font-mono text-[13px]">{mask(data.gmail)}</code>
                <button className="btn btn-sm" type="button" onClick={() => setRawMode(true)}>Edit</button>
                {naming ? (
                  <form className="flex flex-wrap items-center gap-2" onSubmit={(e) => { e.preventDefault(); void save(); }}>
                    <input className="input h-8 w-[220px] max-w-full text-[13px]" value={name} onChange={(e) => setName(e.target.value)} placeholder="Name this search" aria-label="Name this search" autoFocus />
                    <button className="btn-primary btn-sm" type="submit" disabled={!name.trim()}>Save</button>
                    <button className="btn btn-sm" type="button" onClick={() => setNaming(false)}>Cancel</button>
                  </form>
                ) : (
                  <button className="btn btn-sm" type="button" onClick={() => { setName(q.slice(0, 60)); setNaming(true); }}><Bookmark size={14} aria-hidden="true" />Save</button>
                )}
                <span className="ml-auto text-[13px] text-muted">Jev <span className="font-mono">{usd(data.cost.usd)}</span>{data.cost.requests ? ` · ${data.cost.requests} requests` : ""}{data.dropped ? ` · ${data.dropped} ruled out` : ""}</span>
              </>
            )}
          </div>
          {data.compiled ? <Reading c={data.compiled} /> : null}
        </div>
      ) : null}

      {results.length || (data?.results?.length && (onlyLikely || readFilter !== "all")) ? (
        <div className="panel-flush">
          <div className={`flex flex-wrap items-center gap-x-3 gap-y-2.5 border-b border-line py-3 ${pad}`}>
            <label className="flex h-8 items-center gap-2 text-[14px]"><input type="checkbox" checked={allSelected} onChange={toggleAll} /> {selected.size ? `${selected.size} selected` : "Select all"}</label>
            <div className="flex flex-wrap items-center gap-1.5">
              <button className="btn btn-sm" disabled={!selected.size || loading} onClick={() => act("archive")}><Archive size={14} aria-hidden="true" />Archive</button>
              <button className="btn btn-sm" disabled={!selected.size || loading} onClick={() => act("read")}><MailOpen size={14} aria-hidden="true" />Mark Read</button>
              <button className="btn btn-sm" disabled={!selected.size || loading} onClick={() => act("star")}><Star size={14} aria-hidden="true" />Star</button>
              <button className="btn btn-sm" disabled={!selected.size || loading} onClick={() => act("inbox")}><Inbox size={14} aria-hidden="true" />Move to Inbox</button>
              <span className="inline-flex items-center gap-1.5">
                <input className="input h-8 w-[150px] text-[13px]" placeholder="Label name" aria-label="Label name" value={labelName} onChange={(e) => setLabelName(e.target.value)} />
                <button className="btn btn-sm" disabled={!selected.size || loading || !labelName.trim()} onClick={() => act("label", labelName.trim())}><Tag size={14} aria-hidden="true" />Label</button>
              </span>
              <ConfirmButton className="btn btn-sm" armedClassName="btn-primary btn-sm" disabled={!selected.size || loading} icon={<Trash2 size={14} aria-hidden="true" />} label="Trash" confirmLabel={`Trash ${selectedMessageIds.length} Messages`} message="Gmail keeps them in Trash for 30 days, and Undo brings them back." onConfirm={() => act("trash")} />
            </div>
            <div className="ml-auto flex flex-wrap items-center gap-x-3 gap-y-2 text-[13px] text-muted">
              <span className="inline-flex gap-1" role="group" aria-label="Read state">
                {(["all", "unread", "read"] as const).map((f) => <button key={f} type="button" className="toggle" aria-pressed={readFilter === f} onClick={() => setReadFilter(f)}>{f[0].toUpperCase() + f.slice(1)}</button>)}
              </span>
              {primary ? (
                <span className="inline-flex gap-1" role="group" aria-label="Order">
                  <ArrowDownUp size={14} className="self-center" aria-hidden="true" />
                  <button type="button" className="toggle" aria-pressed={sort === "jev"} onClick={() => setSort("jev")}>By Jev</button>
                  <button type="button" className="toggle" aria-pressed={sort === "newest"} onClick={() => setSort("newest")}>Newest</button>
                </span>
              ) : null}
              {primary ? <label className="flex items-center gap-2"><input type="checkbox" checked={onlyLikely} onChange={(e) => setOnlyLikely(e.target.checked)} /> Only likely, 70% or more</label> : null}
              {msg ? <span className="flex items-center gap-1.5 text-ink"><Check size={14} aria-hidden="true" />{msg}</span> : null}
              {lastRun ? <button className="btn btn-sm" onClick={undo}><Undo2 size={14} aria-hidden="true" />Undo</button> : null}
            </div>
          </div>
          <ol className="rows list-none p-0">
            {results.map((r, i) => {
              const s = sender(r.from, hidden);
              const sig = r.signals ?? {};
              const order = primary ? [primary, ...SIGNAL_ORDER.filter((k) => k !== primary)] : SIGNAL_ORDER;
              return (
                <li key={r.threadId} className={`grid grid-cols-[auto_auto_minmax(0,1fr)] gap-x-3 py-4 sm:grid-cols-[auto_auto_minmax(0,1fr)_auto] ${pad} ${selected.has(r.threadId) ? "bg-soft" : ""}`}>
                  <input type="checkbox" className="mt-1.5" checked={selected.has(r.threadId)} onChange={() => toggle(r.threadId)} aria-label={`Select result ${i + 1}`} />
                  <SenderMark from={r.from} />
                  <div className="min-w-0">
                    <div className="flex min-w-0 items-center gap-2">
                      <span className={`truncate ${r.unread ? "font-bold" : "font-medium"}`}>{s.name}</span>
                      <span className="truncate text-[13px] text-muted">{s.domain}</span>
                      {r.latestUnread ? <span className="chip chip--ink shrink-0">{r.unread > 1 ? `${r.unread} unread` : "Unread"}</span> : null}
                    </div>
                    <div className={`truncate text-[15px] ${r.unread ? "font-semibold" : ""}`}>{mask(r.subject)}</div>
                    <div className="truncate text-[14px] text-muted">{mask(r.snippet)}</div>
                    <div className="mt-1 text-[13px] text-muted">
                      {(r.total ?? r.matched) > 1 ? `${r.total ?? r.matched} messages` : "1 message"}
                      {r.lastFromMe !== null ? ` · last from ${r.lastFromMe ? "you" : "them"}` : ""}
                      {r.participants.length > 1 ? ` · ${r.participants.slice(0, 3).map(mask).join(", ")}` : ""}
                    </div>
                    <div className="mt-2.5 flex flex-wrap items-center gap-x-4 gap-y-2">
                      {order.map((k) => (sig[k] !== undefined ? <Meter key={k} value={sig[k]!} label={SIGNAL_LABEL[k]} strong={k === primary} /> : null))}
                      {r.labels.slice(0, 4).map((l) => <span key={l} className="chip">{l}</span>)}
                      {r.starred ? <span className="chip">Starred</span> : null}
                      {!r.inInbox ? <span className="chip">Archived</span> : null}
                    </div>
                  </div>
                  <div className="col-start-3 mt-2.5 flex items-center gap-4 sm:col-start-4 sm:row-start-1 sm:mt-0 sm:flex-col sm:items-end sm:gap-2 sm:text-right">
                    <span className="whitespace-nowrap font-mono text-[12px] text-muted">{r.date ? when(r.date) : ""}</span>
                    <a className="inline-flex items-center gap-1 text-[13px] text-muted no-underline hover:text-ink" href={`https://mail.google.com/mail/u/0/#all/${r.threadId}`} target="_blank" rel="noreferrer">Open <ExternalLink size={14} aria-hidden="true" /></a>
                  </div>
                </li>
              );
            })}
            {!results.length ? <li className={`py-4 text-[14px] text-muted ${pad}`}>Nothing matches these filters. Turn off Only likely, or set the read filter to All.</li> : null}
          </ol>
        </div>
      ) : data && !errorText && !loading ? <p className="panel text-[15px] text-muted">Nothing matched. Loosen the question, or edit the Gmail query.</p> : null}
    </div>
  );
}
