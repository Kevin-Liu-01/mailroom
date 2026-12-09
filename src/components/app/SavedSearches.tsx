"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Bookmark, X } from "lucide-react";

export function SavedSearches({ items }: { items: { id: string; name: string; naturalQuery: string; gmailQuery: string }[] }) {
  const router = useRouter();
  async function remove(id: string) {
    await fetch("/api/searches", { method: "DELETE", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id }) });
    router.refresh();
  }
  return (
    <aside className="panel space-y-3">
      <h2 className="flex items-center gap-2 text-[18px] leading-tight"><Bookmark size={18} aria-hidden="true" />Saved searches</h2>
      {items.length ? (
        <ul className="rows list-none p-0">
          {items.map((s) => (
            <li key={s.id} className="flex items-center gap-2 py-2.5">
              <Link href={`/app/search?q=${encodeURIComponent(s.naturalQuery)}`} className="min-w-0 flex-1 no-underline hover:underline">
                <span className="block truncate text-[14px] font-semibold">{s.name}</span>
                <span className="block truncate font-mono text-[12px] text-muted">{s.gmailQuery}</span>
              </Link>
              <button className="btn-quiet btn-sm btn-icon shrink-0 bg-transparent text-muted hover:bg-soft hover:text-ink" onClick={() => remove(s.id)} aria-label={`Delete the saved search ${s.name}`}><X size={15} aria-hidden="true" /></button>
            </li>
          ))}
        </ul>
      ) : <p className="text-[14px] text-muted">No saved searches yet.</p>}
    </aside>
  );
}
