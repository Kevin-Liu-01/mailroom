"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { Eye, ListChecks, Loader2, Play } from "lucide-react";
import { ConfirmButton } from "@/components/Confirm";
import type { RunSummary } from "@/db/schema";
import { usd, num } from "@/lib/format";

type Result = { runId: string; summary: RunSummary } | { error: string; needsReauth?: boolean };

export function RunControls({ disabled }: { disabled?: boolean }) {
  const router = useRouter();
  const [busy, setBusy] = useState<"dry-run" | "apply" | null>(null);
  const [result, setResult] = useState<Result | null>(null);

  async function run(mode: "dry-run" | "apply") {
    setBusy(mode);
    setResult(null);
    try {
      const res = await fetch("/api/run", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ mode }) });
      setResult((await res.json()) as Result);
      router.refresh();
    } catch (err) {
      setResult({ error: err instanceof Error ? err.message : String(err) });
    } finally {
      setBusy(null);
    }
  }

  return (
    <section className="panel space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-x-8 gap-y-4">
        <div className="flex min-w-0 flex-[1_1_320px] items-center gap-3">
          <span className="tile" aria-hidden="true"><ListChecks size={20} strokeWidth={2.2} aria-hidden="true" /></span>
          <div className="min-w-0">
            <h2 className="text-[18px] leading-tight">Run the policy</h2>
            <p className="mt-1.5 text-[14px] text-muted">Preview shows every change without touching Gmail.</p>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          <button className="btn" disabled={disabled || busy !== null} onClick={() => run("dry-run")}>
            {busy === "dry-run" ? <Loader2 size={16} className="animate-spin" aria-hidden="true" /> : <Eye size={16} aria-hidden="true" />}
            {busy === "dry-run" ? "Previewing…" : "Preview"}
          </button>
          <ConfirmButton
            className="btn-primary"
            icon={busy === "apply" ? <Loader2 size={16} className="animate-spin" aria-hidden="true" /> : <Play size={16} aria-hidden="true" />}
            label="Apply Now"
            confirmLabel="Apply"
            message="Every change gets a receipt and an undo."
            onConfirm={() => run("apply")}
            disabled={disabled || busy !== null}
            busy={busy === "apply"}
            busyLabel="Applying…"
          />
        </div>
      </div>
      {busy ? <p className="text-[14px] text-muted">Working through Gmail{busy === "apply" ? " and Jev" : ""}, which takes about a minute on a big mailbox.</p> : null}
      {result && "error" in result ? (
        <p className="text-[14px] font-semibold">
          {result.needsReauth ? "Gmail access expired or was revoked. Reconnect from the banner above." : result.error}
        </p>
      ) : null}
      {result && "summary" in result ? <div className="border-t border-line pt-5"><SummaryView summary={result.summary} /></div> : null}
    </section>
  );
}

/** One figure of a run: its value in mono, its name under it. */
function Figure({ name, children }: { name: string; children: React.ReactNode }) {
  return (
    <div className="min-w-0">
      <dt className="text-[13px] text-muted">{name}</dt>
      <dd className="num mt-1 text-[22px] leading-tight">{children}</dd>
    </div>
  );
}

export function SummaryView({ summary }: { summary: RunSummary }) {
  const touched = summary.rules.filter((r) => r.matched > 0 || r.error || r.skipped);
  return (
    <div className="space-y-6">
      <dl className="flex flex-wrap gap-x-12 gap-y-5">
        <Figure name="Changed">{num(summary.totalApplied)}</Figure>
        {summary.ai ? (
          <>
            <Figure name="AI judged">{num(summary.ai.messagesJudged)} of {num(summary.ai.messagesConsidered)}</Figure>
            <Figure name="AI cost">{usd(summary.ai.estimatedCostUsd)}</Figure>
            <Figure name="Labeled / archived / flagged">{summary.ai.labeled} / {summary.ai.archived} / {summary.ai.flaggedAction}</Figure>
          </>
        ) : null}
        <Figure name="Took">{(summary.durationMs / 1000).toFixed(1)}s</Figure>
      </dl>
      {touched.length ? (
        <div className="-mx-[clamp(18px,2vw,28px)] overflow-x-auto">
          <table className="table table--stack">
            <thead><tr><th>Rule</th><th>Kind</th><th className="text-right">Matched</th><th className="text-right">Applied</th><th>Note</th></tr></thead>
            <tbody>
              {touched.map((r) => (
                <tr key={r.id}>
                  <td className="font-mono text-[12.5px] max-md:col-[1] max-md:row-[1]">{r.id}</td>
                  <td className="max-md:col-[1] max-md:row-[2] max-md:text-muted">{r.kind}</td>
                  <td className="text-right font-mono max-md:col-[2] max-md:row-[1]" data-unit="matched">{num(r.matched)}</td>
                  <td className="text-right font-mono max-md:col-[2] max-md:row-[2]" data-unit="applied">{num(r.applied)}</td>
                  <td className="text-[13px] text-muted">{r.error ?? r.skipped ?? ""}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : <p className="text-[14px] text-muted">Nothing matched, so the mailbox already follows the policy.</p>}
    </div>
  );
}
