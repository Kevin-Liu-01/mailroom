import { Search } from "lucide-react";
import { redirect } from "next/navigation";
import { desc, eq } from "drizzle-orm";
import { auth } from "@/auth";
import { db, schema } from "@/db";
import { SearchBox } from "@/components/app/SearchBox";
import { SearchResults } from "@/components/app/SearchResults";
import { SavedSearches } from "@/components/app/SavedSearches";
import { Empty, PageHead } from "@/components/app/Bits";

export const dynamic = "force-dynamic";

export default async function SearchPage({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const session = await auth();
  if (!session?.user?.id) redirect("/");
  const { q = "" } = await searchParams;
  const saved = await db.select().from(schema.savedSearches).where(eq(schema.savedSearches.userId, session.user.id)).orderBy(desc(schema.savedSearches.createdAt)).limit(20);
  return (
    <div className="column app-page space-y-10">
      <PageHead icon={Search} title="Search" />
      <SearchBox initial={q} autoFocus={!q} />
      <div className="grid grid-cols-1 items-start gap-x-4 gap-y-10 lg:grid-cols-[minmax(0,1fr)_300px]">
        {/* The results land after the page paints; holding their room keeps the footer from jumping when they do.
            Each question gets its own results, so a new one shows the search at work instead of the last answer. */}
        <div className={`min-w-0 ${q ? "min-h-[70vh]" : ""}`}>{q ? <SearchResults key={q} q={q} /> : <Empty icon={Search}>Type a question, or pick one above.</Empty>}</div>
        <SavedSearches items={saved.map((s) => ({ id: s.id, name: s.name, naturalQuery: s.naturalQuery, gmailQuery: s.gmailQuery }))} />
      </div>
    </div>
  );
}
