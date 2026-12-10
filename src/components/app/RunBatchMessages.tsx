"use client";
import { useMask } from "@/components/app/Privacy";
import { useEffect, useState } from "react";
import { Loader2 } from "lucide-react";
import { SenderMark } from "@/components/app/SenderMark";
import { when } from "@/lib/format";

type Row = { id: string; gone?: true; from?: string; subject?: string; date?: string | null; inTrash?: boolean; inInbox?: boolean; unread?: boolean; labels?: string[] };

const senderName = (from: string) => {
  const m = from.match(/^\s*"?([^"<]+?)"?\s*<[^>]+>/);
  return (m ? m[1] : from.replace(/<.*>/, "")).trim() || from;
};

/** A row's shape while it is read from Gmail, the same height as the row it becomes. */
function Placeholder() {
  return (
    <li className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3 py-2.5 text-[14px]" aria-hidden="true">
      <span className="size-8 rounded-full bg-soft" />
      <span className="min-w-0">
        <span className="block"><span className="inline-block h-3 w-40 max-w-full rounded-[3px] bg-soft align-middle" /></span>
        <span className="block"><span className="inline-block h-3 w-64 max-w-full rounded-[3px] bg-soft align-middle" /></span>
      </span>
      <span />
    </li>
  );
}

/**
 * The emails one batch touched: sender, subject, date, and where each sits in Gmail now. Ten first, then thirty at a
 * time. Rows being read hold their place, so nothing under the list moves when they land.
 */
export function RunBatchMessages({ runId, batchId, total }: { runId: string; batchId: string; total: number }) {
  const mask = useMask();
  const [rows, setRows] = useState<Row[]>([]);
  const [pending, setPending] = useState(() => Math.min(10, total));
  const [error, setError] = useState<string | null>(null);

  async function load(offset: number, limit: number) {
    setPending(Math.min(limit, total - offset));
    try {
      const res = await fetch(`/api/runs/${runId}/batches/${batchId}?offset=${offset}&limit=${limit}`);
      const json = (await res.json()) as { rows?: Row[]; error?: string };
      if (json.error) setError(json.error);
      else setRows((r) => [...r, ...(json.rows ?? [])]);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not read these from Gmail.");
    }
    setPending(0);
  }
  useEffect(() => {
    let live = true;
    fetch(`/api/runs/${runId}/batches/${batchId}?offset=0&limit=10`).then((r) => r.json()).then((json: { rows?: Row[]; error?: string }) => {
      if (!live) return;
      if (json.error) setError(json.error); else setRows(json.rows ?? []);
      setPending(0);
    }).catch((err: unknown) => { if (live) { setError(err instanceof Error ? err.message : "Could not read these from Gmail."); setPending(0); } });
    return () => { live = false; };
  }, [runId, batchId]);

  const remaining = total - rows.length;
  return (
    <div>
      <ul className="rows list-none p-0">
        {rows.map((r) => (
          <li key={r.id} className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3 py-2.5 text-[14px]">
            {r.gone ? <span className="size-8" aria-hidden="true" /> : <SenderMark from={r.from ?? ""} size={18} />}
            <span className="min-w-0">
              {r.gone ? <span className="flex min-h-[2lh] items-center text-muted">No longer in Gmail</span> : (
                <>
                  <span className="flex items-baseline gap-2">
                    <span className={`truncate ${r.unread ? "font-semibold" : "font-medium"}`}>{mask(senderName(r.from ?? ""))}</span>
                    <span className="shrink-0 font-mono text-[12px] text-muted">{r.date ? when(r.date) : ""}</span>
                  </span>
                  <span className="block truncate text-muted">{mask(r.subject)}</span>
                </>
              )}
            </span>
            {r.gone ? <span /> : r.inTrash ? <span className="chip chip--ink">Trash</span> : r.inInbox ? <span className="chip text-ink">Inbox</span> : <span className="chip">Archived</span>}
          </li>
        ))}
        {Array.from({ length: pending }, (_, i) => <Placeholder key={`p${i}`} />)}
      </ul>
      {error ? <p className="mt-2 text-[14px] text-muted">{error}</p> : null}
      {/* The button holds its place through a load, so it never appears late and pushes the page. */}
      {!error && remaining > pending ? (
        <button type="button" className="btn btn-sm mt-3" disabled={pending > 0} onClick={() => load(rows.length, 30)}>
          {pending ? <><Loader2 size={14} className="animate-spin" aria-hidden="true" />Reading from Gmail…</> : `Show ${Math.min(remaining, 30)} More of ${remaining}`}
        </button>
      ) : null}
    </div>
  );
}
