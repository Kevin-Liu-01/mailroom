import { Clock, SlidersHorizontal } from "lucide-react";
import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { PolicyEditor } from "@/components/PolicyEditor";
import { Meta, PageHead } from "@/components/app/Bits";

export const dynamic = "force-dynamic";

export default async function PolicyPage() {
  const session = await auth();
  if (!session?.user?.id) redirect("/");
  return (
    <div className="section space-y-8">
      <PageHead icon={<SlidersHorizontal size={26} />} title="Policy">
        <Meta icon={Clock}>Changes apply from the next run.</Meta>
      </PageHead>
      <PolicyEditor />
    </div>
  );
}
