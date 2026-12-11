"use client";
import { useHideEmails } from "@/components/app/Privacy";
import { useCallback, useMemo, useState } from "react";
import { ATTENTION_OWN_MAX, CATEGORIES, type CategoryId, type PolicyConfig } from "@/lib/policy/schema";
import { ATTENTION_PATTERNS, patternSearch } from "@/lib/policy/attention";
import type { Rule } from "@/lib/policy/rules";
import { RoutesEditor } from "@/components/RoutesEditor";
import { FiltersCard } from "@/components/FiltersCard";

type Api = { policy: PolicyConfig; scheduleEnabled: boolean; rules: Rule[]; error?: string };
const cats = CATEGORIES.filter((c) => c.label) as { id: CategoryId; label: string; description: string }[];

function Section({ title, hint, children }: { title: string; hint?: string; children: React.ReactNode }) {
  return (
    <section className="panel space-y-6">
      <div>
        <h2 className="text-[18px] leading-tight">{title}</h2>
        {hint ? <p className="mt-1.5 max-w-[72ch] text-[14px] text-muted">{hint}</p> : null}
      </div>
      {children}
    </section>
  );
}

function CategoryPicker({ label, value, onChange }: { label: string; value: CategoryId[]; onChange: (v: CategoryId[]) => void }) {
  return (
    <div className="space-y-2.5">
      <p className="text-[14px] font-semibold">{label}</p>
      <div className="flex flex-wrap gap-1.5">
        {cats.map((c) => {
          const on = value.includes(c.id);
          return (
            <button key={c.id} type="button" className="toggle" aria-pressed={on} onClick={() => onChange(on ? value.filter((v) => v !== c.id) : [...value, c.id])}>
              {c.label}
            </button>
          );
        })}
      </div>
    </div>
  );
}

function Days({ label, value, onChange, allowOff }: { label: string; value: number | null; onChange: (v: number | null) => void; allowOff?: boolean }) {
  return (
    <label className="flex min-h-10 items-center justify-between gap-3 text-[14px]">
      <span>{label}</span>
      <span className="flex shrink-0 items-center gap-2">
        {allowOff ? <input type="checkbox" checked={value !== null} onChange={(e) => onChange(e.target.checked ? 30 : null)} aria-label={`${label}, on`} /> : null}
        <input type="number" min={1} max={3650} className="input h-9 w-20 text-right font-mono text-[13.5px]" disabled={value === null}
          value={value ?? ""} onChange={(e) => onChange(Math.max(1, Number(e.target.value) || 1))} />
        <span className="w-9 text-muted">days</span>
      </span>
    </label>
  );
}

function Num({ label, value, onChange, step = 0.05, min = 0, max = 1 }: { label: string; value: number; onChange: (v: number) => void; step?: number; min?: number; max?: number }) {
  return (
    <label className="flex min-h-10 items-center justify-between gap-3 text-[14px]">
      <span>{label}</span>
      <input type="number" step={step} min={min} max={max} className="input h-9 w-24 shrink-0 text-right font-mono text-[13.5px]" value={value} onChange={(e) => onChange(Number(e.target.value))} />
    </label>
  );
}

const parseLines = (text: string) => text.split(/\n|,/).map((s) => s.trim()).filter(Boolean);

function Lines({ label, hint, value, onChange }: { label: string; hint: string; value: string[]; onChange: (v: string[]) => void }) {
  const hidden = useHideEmails();
  // The text as typed, so a space or a new line survives until the next word comes; the policy gets the parsed list.
  const [text, setText] = useState(() => value.join("\n"));
  // A reset or a reload replaces the list from outside: show that list.
  if (parseLines(text).join("\n") !== value.join("\n")) setText(value.join("\n"));
  return (
    <label className="block space-y-2 text-[14px]">
      <span className="font-semibold">{label}</span>
      <textarea className={`input h-28 font-mono text-[12.5px] ${hidden ? "blur-[5px]" : ""}`} value={text} placeholder={hint}
        onChange={(e) => { setText(e.target.value); onChange(parseLines(e.target.value)); }} />
    </label>
  );
}

export function PolicyEditor({ initial }: { initial: Api }) {
  const hidden = useHideEmails();
  const [data, setData] = useState<Api>(initial);
  const [policy, setPolicy] = useState<PolicyConfig>(initial.policy);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  // Read out once a save lands, since the bar that held the Save button is gone by then.
  const [announce, setAnnounce] = useState("");
  const [suggesting, setSuggesting] = useState(false);
  const [suggestions, setSuggestions] = useState<{ domain: string; count: number }[] | null>(null);
  const [suggestError, setSuggestError] = useState<string | null>(null);
  // Bumped when the policy is reloaded from the server (after adopting filters), so editors remount with fresh rows.
  const [version, setVersion] = useState(0);
  const [savedAt, setSavedAt] = useState(0);

  const apply = useCallback((d: Api) => { setData(d); setPolicy(d.policy); setVersion((v) => v + 1); }, []);
  const load = useCallback(() => fetch("/api/policy").then((r) => r.json()).then(apply), [apply]);

  const dirty = useMemo(() => JSON.stringify(data.policy) !== JSON.stringify(policy), [data, policy]);
  // The bar exists only while there is something to save, or a save that failed.
  const showBar = dirty || saveError !== null;

  async function save() {
    setSaving(true); setSaveError(null); setAnnounce("");
    // A route left blank is a row being typed, not a rule: drop it rather than fail the save.
    const clean = { ...policy, filing: { ...policy.filing, routes: policy.filing.routes.filter((r) => r.from || r.subject) } };
    try {
      const res = await fetch("/api/policy", { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ policy: clean }) });
      const d = (await res.json()) as Api;
      if (res.ok) {
        setData({ ...d, scheduleEnabled: data.scheduleEnabled }); setPolicy(d.policy); setSavedAt(Date.now()); setAnnounce("Policy saved.");
        // Dropped blank rows would leave the route editor's rows out of step with the saved routes.
        if (clean.filing.routes.length !== policy.filing.routes.length) setVersion((v) => v + 1);
      } else setSaveError(d.error ?? "Could not save the policy.");
    } catch {
      setSaveError("Could not reach Mailroom. Try again.");
    }
    setSaving(false);
  }

  function reset() { setPolicy(data.policy); setSaveError(null); setVersion((v) => v + 1); }

  async function suggest() {
    setSuggesting(true); setSuggestError(null);
    const res = await fetch("/api/senders");
    const d = (await res.json()) as { suggestions?: { domain: string; count: number }[]; error?: string };
    setSuggestions(d.suggestions ?? []);
    if (d.error) setSuggestError(d.error);
    setSuggesting(false);
  }

  const set = (patch: Partial<PolicyConfig>) => { setPolicy({ ...policy, ...patch }); setSaveError(null); setAnnounce(""); };
  const setAttention = (patch: Partial<PolicyConfig["attention"]>) => set({ attention: { ...policy.attention, ...patch } });
  // Counted the way the API counts it, so the limit shows before a save is refused.
  const ownChars = [...policy.attention.senders, ...policy.attention.subjects].join(" OR ").length;

  return (
    <div className={`space-y-4${showBar ? " pb-20" : ""}`}>
      <Section title="Categories">
        <CategoryPicker label="Skip the inbox" value={policy.categories.skipInbox} onChange={(v) => set({ categories: { ...policy.categories, skipInbox: v } })} />
        <CategoryPicker label="Never important" value={policy.categories.neverImportant} onChange={(v) => set({ categories: { ...policy.categories, neverImportant: v } })} />
        <CategoryPicker label="Protected from trash rules" value={policy.categories.protected} onChange={(v) => set({ categories: { ...policy.categories, protected: v } })} />
      </Section>

      <Section title="Mail that needs you" hint="It stays in the inbox and moves to Primary with Action Needed. No rule archives it, marks it read or trashes it.">
        <div className="space-y-2.5">
          <p className="text-[14px] font-semibold">Built-in searches</p>
          <div className="flex flex-wrap gap-1.5">
            {ATTENTION_PATTERNS.map((p) => {
              const on = !policy.attention.builtinsOff.includes(p.id);
              return (
                <button key={p.id} type="button" className="toggle" aria-pressed={on} title={patternSearch(p)}
                  onClick={() => setAttention({ builtinsOff: on ? [...policy.attention.builtinsOff, p.id] : policy.attention.builtinsOff.filter((id) => id !== p.id) })}>
                  {p.name}
                </button>
              );
            })}
          </div>
        </div>
        <div className="space-y-2">
          <div className="grid grid-cols-1 gap-x-6 gap-y-5 md:grid-cols-2">
            <Lines label="Senders" hint="landlord@example.com&#10;billing.example.com" value={policy.attention.senders} onChange={(v) => setAttention({ senders: v })} />
            <Lines label="Subject words" hint="1099&#10;W-2" value={policy.attention.subjects} onChange={(v) => setAttention({ subjects: v })} />
          </div>
          <p className={`text-[13px] ${ownChars > ATTENTION_OWN_MAX ? "text-[color:var(--c-red)]" : "text-muted"}`}>
            <span className="font-mono tabular-nums">{ownChars}</span> of {ATTENTION_OWN_MAX} characters
          </p>
        </div>
      </Section>

      <Section title="Filing" hint="Each route becomes a Gmail filter that files new mail from its senders as it arrives.">
        <RoutesEditor key={version} policy={policy} onChange={(filing) => set({ filing })} />
      </Section>

      <FiltersCard refreshKey={savedAt} onPolicyChanged={load} />

      <Section title="Aging" hint="Gmail keeps trashed mail for 30 days before it deletes it.">
        <div className="grid grid-cols-1 gap-x-12 gap-y-1 lg:grid-cols-2">
          <Days label="Archive skip-inbox stragglers after" value={policy.aging.archiveStragglersAfterDays} onChange={(v) => set({ aging: { ...policy.aging, archiveStragglersAfterDays: v ?? 2 } })} />
          <Days label="Trash security codes after" allowOff value={policy.aging.trashSecurityCodesAfterDays} onChange={(v) => set({ aging: { ...policy.aging, trashSecurityCodesAfterDays: v } })} />
          <Days label="Trash dev notifications after" allowOff value={policy.aging.trashDevAfterDays} onChange={(v) => set({ aging: { ...policy.aging, trashDevAfterDays: v } })} />
          <Days label="Trash social notifications after" allowOff value={policy.aging.trashSocialAfterDays} onChange={(v) => set({ aging: { ...policy.aging, trashSocialAfterDays: v } })} />
          <Days label="Trash marketing after" allowOff value={policy.aging.trashMarketingAfterDays} onChange={(v) => set({ aging: { ...policy.aging, trashMarketingAfterDays: v } })} />
          <Days label="Mark promotions read after" allowOff value={policy.aging.markReadPromotionsAfterDays} onChange={(v) => set({ aging: { ...policy.aging, markReadPromotionsAfterDays: v } })} />
          <Days label="Mark social read after" allowOff value={policy.aging.markReadSocialAfterDays} onChange={(v) => set({ aging: { ...policy.aging, markReadSocialAfterDays: v } })} />
          <Days label="Mark updates read after" allowOff value={policy.aging.markReadUpdatesAfterDays} onChange={(v) => set({ aging: { ...policy.aging, markReadUpdatesAfterDays: v } })} />
          <Num label="Refuse a trash rule above this many messages" value={policy.aging.maxTrashPerRule} step={100} min={0} max={50000} onChange={(v) => set({ aging: { ...policy.aging, maxTrashPerRule: Math.round(v) } })} />
        </div>
      </Section>

      <Section title="Senders" hint="Heavy promotional senders get the Marketing label and never count as important. Work and family senders always count as important.">
        <div className="grid grid-cols-1 gap-x-6 gap-y-5 md:grid-cols-3">
          <div className="space-y-2.5">
            <Lines label="Heavy promotional senders" hint="em.target.com&#10;email.chipotle.com" value={policy.senders.heavyPromo} onChange={(v) => set({ senders: { ...policy.senders, heavyPromo: v } })} />
            <button type="button" className="btn btn-sm" disabled={suggesting} onClick={suggest}>{suggesting ? "Sampling Your Promotions Tab…" : "Suggest from My Promotions"}</button>
            {suggestions ? (
              <div className="flex flex-wrap gap-1.5">
                {suggestions.filter((s) => !policy.senders.heavyPromo.includes(s.domain)).map((s) => (
                  <button key={s.domain} type="button" className="toggle" title={`Add ${s.domain}`} onClick={() => set({ senders: { ...policy.senders, heavyPromo: [...policy.senders.heavyPromo, s.domain] } })}>
                    {s.domain} <span className="font-mono text-[12px]">{s.count}</span>
                  </button>
                ))}
                {suggestions.length === 0 ? <span className="text-[13px] text-muted">{suggestError ?? "No promotions in the last 90 days."}</span> : null}
              </div>
            ) : null}
          </div>
          <Lines label="Work domains" hint="mycompany.com" value={policy.senders.work} onChange={(v) => set({ senders: { ...policy.senders, work: v } })} />
          <Lines label="Family and friends" hint="mom@gmail.com&#10;dad@gmail.com" value={policy.senders.family} onChange={(v) => set({ senders: { ...policy.senders, family: v } })} />
        </div>
        <div className="grid grid-cols-1 gap-x-6 gap-y-5 md:grid-cols-2">
          <Lines label="Protected senders" hint="landlord@example.com&#10;accountant.co" value={policy.senders.protected} onChange={(v) => set({ senders: { ...policy.senders, protected: v } })} />
          <label className="block space-y-2 text-[14px]">
            <span className="font-semibold">Per-sender trash schedule</span>
            <textarea className={`input h-28 font-mono text-[12.5px] ${hidden ? "blur-[5px]" : ""}`} placeholder="em.target.com 30&#10;news.arcteryx.com 1"
              value={Object.entries(policy.senders.trashAfterDays).map(([d, n]) => `${d} ${n}`).join("\n")}
              onChange={(e) => { const next: Record<string, number> = {}; for (const line of e.target.value.split("\n")) { const [d, n] = line.trim().split(/\s+/); if (d && d.length >= 3) next[d] = Math.max(1, Number(n) || 30); } set({ senders: { ...policy.senders, trashAfterDays: next } }); }} />
            <span className="block text-[13px] text-muted">Decisions on the Senders page write these lines.</span>
          </label>
        </div>
      </Section>

      <Section title="Jev triage" hint="Jev judges Primary-tab mail that no rule placed, once per message, from its metadata. Thresholds are probabilities from 0 to 1.">
        <label className="flex items-center gap-2.5 text-[14px] font-semibold"><input type="checkbox" checked={policy.ai.enabled} onChange={(e) => set({ ai: { ...policy.ai, enabled: e.target.checked } })} /> Enabled</label>
        <div className="grid grid-cols-1 gap-x-12 gap-y-1 lg:grid-cols-2">
          <Num label="Days to look back" value={policy.ai.lookbackDays} step={1} min={1} max={365} onChange={(v) => set({ ai: { ...policy.ai, lookbackDays: Math.round(v) } })} />
          <Num label="Max messages per run" value={policy.ai.maxMessagesPerRun} step={50} min={0} max={2000} onChange={(v) => set({ ai: { ...policy.ai, maxMessagesPerRun: Math.round(v) } })} />
          <Num label="Label when category confidence ≥" value={policy.ai.labelConfidence} onChange={(v) => set({ ai: { ...policy.ai, labelConfidence: v } })} />
          <Num label="Archive automated mail when probability ≥" value={policy.ai.archiveAutomatedThreshold} onChange={(v) => set({ ai: { ...policy.ai, archiveAutomatedThreshold: v } })} />
          <Num label="Flag Action Needed when probability ≥" value={policy.ai.flagActionThreshold} onChange={(v) => set({ ai: { ...policy.ai, flagActionThreshold: v } })} />
          <Num label="Budget per run in USD" value={policy.ai.budgetUsdPerRun} step={0.05} min={0} max={50} onChange={(v) => set({ ai: { ...policy.ai, budgetUsdPerRun: v } })} />
        </div>
        <label className="flex items-center gap-2.5 text-[14px]"><input type="checkbox" checked={policy.ai.archiveAutomated} onChange={(e) => set({ ai: { ...policy.ai, archiveAutomated: e.target.checked } })} /> Archive confident automated mail out of Primary</label>
        <CategoryPicker label="Categories Jev may archive" value={policy.ai.archiveCategories} onChange={(v) => set({ ai: { ...policy.ai, archiveCategories: v } })} />
      </Section>

      {showBar ? (
        <div className="save-bar fixed inset-x-0 bottom-4 z-20 mx-auto flex w-fit max-w-[calc(100%-2rem)] flex-wrap items-center gap-x-5 gap-y-2 rounded-[12px] border border-edge bg-page py-2.5 pl-4 pr-2.5 shadow-[0_16px_40px_-16px_rgb(0_0_0/0.3)]">
          <span role="status" className="text-[14px] font-semibold">{saveError ?? "Unsaved changes"}</span>
          <div className="flex gap-2">
            <button className="btn" type="button" disabled={saving} onClick={reset}>Reset</button>
            <button className="btn-primary" type="button" disabled={!dirty || saving} onClick={save}>{saving ? "Saving…" : "Save Policy"}</button>
          </div>
        </div>
      ) : null}
      <p role="status" className="sr-only">{announce}</p>

      {data.rules.length ? (
        <Section title="Daily rules" hint="Paste any query into Gmail search to see what it matches.">
          <ul className="rows list-none p-0">
            {data.rules.map((r) => (
              <li key={r.id} className="grid grid-cols-1 items-baseline gap-x-3 gap-y-1.5 py-2.5 sm:grid-cols-[5.5rem_minmax(0,1fr)]"><span className="chip w-fit">{r.kind}</span><span className="break-words font-mono text-[12.5px]">{r.query}</span></li>
            ))}
          </ul>
        </Section>
      ) : null}
    </div>
  );
}
