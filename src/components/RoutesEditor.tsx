"use client";
import { useHideEmails, useMask } from "@/components/app/Privacy";
import { useMemo, useState } from "react";
import { AlertTriangle, ChevronDown, Plus, Star, Trash2 } from "lucide-react";
import { CATEGORIES, type PolicyConfig } from "@/lib/policy/schema";
import { BUILTIN_ROUTES, compileRoutes, routeLabels, senderTokens, type FileCategory, type Route } from "@/lib/policy/routes";

const cats = CATEGORIES.filter((c) => c.label) as { id: FileCategory; label: string }[];
const labelOf = (id: FileCategory) => cats.find((c) => c.id === id)?.label ?? id;

/** Senders are stored as Gmail's "a OR b"; edited one per line. */
const toLines = (expr?: string) => senderTokens(expr).join("\n");
const fromLines = (text: string) => senderTokens(text.replace(/\n/g, " OR ")).join(" OR ") || undefined;

function RouteRow({ route, onChange, onRemove }: { route: Route; onChange: (r: Route) => void; onRemove: () => void }) {
  const hidden = useHideEmails();
  const [senders, setSenders] = useState(toLines(route.from));
  const count = senderTokens(route.from).length;
  return (
    <li className="space-y-4 py-5">
      <div className="flex flex-wrap items-center gap-2">
        <select className="input h-9 w-auto text-[14px]" value={route.category} onChange={(e) => onChange({ ...route, category: e.target.value as FileCategory })} aria-label="Category">
          {cats.map((c) => <option key={c.id} value={c.id}>{c.label}</option>)}
        </select>
        <span className="text-muted">/</span>
        <input className="input h-9 w-44 text-[14px]" placeholder="Sub-label, optional" value={route.sub ?? ""} onChange={(e) => onChange({ ...route, sub: e.target.value.replace(/[/"]/g, "") || undefined })} aria-label="Sub-label" />
        <span className="font-mono text-[12.5px] text-muted">→ {routeLabels(route).join(" + ")}</span>
        <span className="ml-auto flex items-center gap-1.5">
          <button type="button" className="toggle" onClick={() => onChange({ ...route, star: !route.star || undefined })} aria-pressed={Boolean(route.star)} title="Star this mail, which also protects it from trash rules"><Star size={14} aria-hidden="true" />Star</button>
          <button type="button" className="btn btn-sm" onClick={onRemove}><Trash2 size={14} aria-hidden="true" />Remove</button>
        </span>
      </div>
      <div className="grid grid-cols-1 gap-4 md:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)_minmax(0,1fr)]">
        <label className="block space-y-1.5 text-[13.5px]">
          <span className="text-muted">Senders, one per line{count ? ` · ${count}` : ""}</span>
          <textarea className={`input h-24 font-mono text-[12.5px] ${hidden ? "blur-[5px]" : ""}`} placeholder={"uber.com\nreceipts@lyft.com"} value={senders}
            onChange={(e) => { setSenders(e.target.value); onChange({ ...route, from: fromLines(e.target.value) }); }} />
        </label>
        <label className="block space-y-1.5 text-[13.5px]">
          <span className="text-muted">Only if the subject has</span>
          <input className="input h-9 text-[13.5px]" placeholder='receipt OR "your order"' value={route.subject ?? ""} onChange={(e) => onChange({ ...route, subject: e.target.value || undefined })} />
          <span className="block text-[12.5px] text-muted">Leave empty for all mail from these senders.</span>
        </label>
        <label className="block space-y-1.5 text-[13.5px]">
          <span className="text-muted">Except if the subject has</span>
          <input className="input h-9 text-[13.5px]" placeholder="code OR password" value={route.except ?? ""} onChange={(e) => onChange({ ...route, except: e.target.value || undefined })} />
        </label>
      </div>
    </li>
  );
}

/**
 * Filing: your routes (where mail from a sender goes), the built-in routes with an off switch each, and any
 * conflicts. Overlaps are resolved by rule when the filters compile; only true conflicts are shown here.
 */
export function RoutesEditor({ policy, onChange }: { policy: PolicyConfig; onChange: (filing: PolicyConfig["filing"]) => void }) {
  const mask = useMask();
  const { routes, builtinsOff } = policy.filing;
  const compiled = useMemo(() => compileRoutes(policy), [policy]);
  const [keys, setKeys] = useState(() => routes.map((_, i) => i));
  const [nextKey, setNextKey] = useState(routes.length);
  const set = (next: Route[]) => onChange({ ...policy.filing, routes: next });
  const grouped = useMemo(() => cats.map((c) => ({ cat: c, routes: BUILTIN_ROUTES.filter((b) => b.category === c.id) })).filter((g) => g.routes.length), []);

  return (
    <div className="space-y-6">
      <label className="flex items-start gap-3 text-[14px]">
        <input type="checkbox" className="mt-0.5" checked={policy.filing.manage} onChange={(e) => onChange({ ...policy.filing, manage: e.target.checked })} />
        <span><span className="font-semibold">Let Mailroom manage my Gmail filters</span><span className="mt-0.5 block text-muted">When this is off, Mailroom keeps your routes but never creates, changes or removes a filter. Search, trash and Jev still work.</span></span>
      </label>
      {compiled.conflicts.length ? (
        <div className="space-y-1.5 rounded-[6px] bg-panel p-4 text-[14px]">
          <p className="flex items-center gap-2 font-semibold"><AlertTriangle size={15} aria-hidden="true" />{compiled.conflicts.length === 1 ? "One sender is" : `${compiled.conflicts.length} senders are`} filed into two categories</p>
          <ul className="list-none space-y-0.5 p-0 text-muted">
            {compiled.conflicts.map((c) => <li key={c.sender}><span className="font-mono text-ink">{mask(c.sender)}</span> goes to {c.categories.map(labelOf).join(" and ")}. Remove it from one.</li>)}
          </ul>
        </div>
      ) : null}

      <div>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-[15px] font-semibold">Your routes <span className="font-mono text-[13px] font-normal text-muted">{routes.length}</span></p>
          <button type="button" className="btn btn-sm" onClick={() => { set([...routes, { category: "receipts", from: undefined }]); setKeys([...keys, nextKey]); setNextKey(nextKey + 1); }}><Plus size={14} aria-hidden="true" />Add Route</button>
        </div>
        {routes.length ? (
          <ul className="rows list-none p-0">
            {routes.map((r, i) => (
              <RouteRow key={keys[i] ?? `r${i}`} route={r}
                onChange={(next) => set(routes.map((x, j) => (j === i ? next : x)))}
                onRemove={() => { set(routes.filter((_, j) => j !== i)); setKeys(keys.filter((_, j) => j !== i)); }} />
            ))}
          </ul>
        ) : <p className="mt-2 text-[14px] text-muted">No routes yet. Add one, or adopt your Gmail filters below.</p>}
        <p className="mt-3 text-[13px] text-muted">Your routes win over the built-in ones. A more specific sender always wins, and a route with subject words keeps that part of a sender&apos;s mail.</p>
      </div>

      <details className="group border-t border-line pt-5">
        <summary className="flex cursor-pointer list-none items-center gap-2 text-[15px] font-semibold">
          Built-in routes <span className="font-normal text-muted">· {BUILTIN_ROUTES.length - builtinsOff.length} of {BUILTIN_ROUTES.length} on</span>
          <ChevronDown size={15} className="text-muted transition-transform group-open:rotate-180" aria-hidden="true" />
        </summary>
        <div className="mt-5 grid grid-cols-1 gap-x-10 gap-y-7 sm:grid-cols-2">
          {grouped.map(({ cat, routes: bs }) => (
            <div key={cat.id} className="min-w-0 space-y-2.5">
              <p className="text-[14px] font-semibold">{cat.label}</p>
              <ul className="list-none space-y-2.5 p-0">
                {bs.map((b) => {
                  const on = !builtinsOff.includes(b.id);
                  const n = senderTokens(b.from).length;
                  return (
                    <li key={b.id} className="flex items-start gap-2.5 text-[13.5px]">
                      <input type="checkbox" className="mt-0.5" checked={on} aria-label={`${b.name} on`}
                        onChange={() => onChange({ ...policy.filing, builtinsOff: on ? [...builtinsOff, b.id] : builtinsOff.filter((x) => x !== b.id) })} />
                      <span className="min-w-0">
                        <span className={on ? "" : "text-muted line-through"}>{b.name}</span>
                        <span className="block truncate font-mono text-[12px] text-muted" title={b.from ?? b.subject}>
                          {n ? `${n} senders: ${senderTokens(b.from).slice(0, 4).join(", ")}${n > 4 ? ", …" : ""}` : `subject: ${b.subject?.slice(0, 60)}…`}{b.subject && n ? " · only receipts" : ""}{b.except ? (b.category === "marketing" ? " · not account mail" : " · not promotions") : ""}
                        </span>
                      </span>
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}
        </div>
      </details>
    </div>
  );
}
