import { Clock, SlidersHorizontal } from "lucide-react";
import { redirect } from "next/navigation";
import { eq } from "drizzle-orm";
import { auth } from "@/auth";
import { db, schema } from "@/db";
import { buildRules } from "@/lib/policy/rules";
import { PolicyEditor } from "@/components/PolicyEditor";
import { Meta, PageHead } from "@/components/app/Bits";

export const dynamic = "force-dynamic";

export default async function PolicyPage() {
  const session = await auth();
  if (!session?.user?.id) redirect("/");
  const [mb] = await db.select().from(schema.mailboxes).where(eq(schema.mailboxes.userId, session.user.id)).limit(1);
  if (!mb) redirect("/");
  return (
    <div className="column app-page space-y-10">
      <PageHead icon={SlidersHorizontal} title="Policy">
        <Meta icon={Clock}>Changes apply from the next run.</Meta>
      </PageHead>
      {/* The editor starts from the saved policy, so the page paints whole and nothing below it moves. */}
      <PolicyEditor initial={{ policy: mb.policy, scheduleEnabled: mb.scheduleEnabled, rules: buildRules(mb.policy) }} />
    </div>
  );
}
