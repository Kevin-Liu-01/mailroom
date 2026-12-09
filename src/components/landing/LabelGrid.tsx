import { CATEGORIES, type CategoryId, type PolicyConfig } from "@/lib/policy/schema";
import { Brand, CATEGORY_BRANDS, Person } from "./Brand";

/*
 * The thirteen labels in one panel: each name, the senders you would expect under it, and the one thing the policy
 * does with it. No descriptions; the marks do the explaining.
 */
type Labeled = Exclude<(typeof CATEGORIES)[number], { label: null }>;
const LABELED = CATEGORIES.filter((c): c is Labeled => c.id !== "other");
const PEOPLE = ["MK", "JR", "AL"];

function tagFor(id: CategoryId, policy: PolicyConfig): string {
  const { skipInbox, protected: protectedIds, neverImportant } = policy.categories;
  if (skipInbox.includes(id)) return "Skips inbox";
  if (protectedIds.includes(id)) return "Protected";
  if (neverImportant.includes(id)) return "Not important";
  return "Stays in inbox";
}

export function LabelGrid({ policy }: { policy: PolicyConfig }) {
  return (
    <ul className="panel m-0 grid list-none grid-cols-1 gap-x-10 gap-y-9 sm:grid-cols-2 lg:grid-cols-3 lg:p-10">
      {LABELED.map((c) => {
        const tag = tagFor(c.id, policy);
        const marks = (CATEGORY_BRANDS[c.id] ?? []).slice(0, 5);
        return (
          <li key={c.id} className="min-w-0">
            <div className="flex items-center justify-between gap-3">
              <span className="display min-w-0 truncate text-[22px] leading-tight">{c.label}</span>
              <span className={`chip shrink-0 ${tag === "Skips inbox" ? "chip--ink" : ""}`}>{tag}</span>
            </div>
            <div className="mt-4 flex items-center gap-2" aria-label={c.id === "personal" ? "People who write to you" : `Senders labeled ${c.label}`}>
              {c.id === "personal"
                ? PEOPLE.map((p) => <span key={p} className="tile tile--mark"><Person initials={p} size={26} /></span>)
                : marks.map((id) => <span key={id} className="tile tile--mark"><Brand id={id} size={20} /></span>)}
            </div>
          </li>
        );
      })}
    </ul>
  );
}
