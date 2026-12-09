"use client";
import { useState } from "react";

/** The daily-run switch: the one control shape, filled with ink while the schedule is on. */
export function ScheduleToggle({ enabled }: { enabled: boolean }) {
  const [on, setOn] = useState(enabled);
  const [saving, setSaving] = useState(false);
  async function toggle() {
    setSaving(true);
    const next = !on;
    const res = await fetch("/api/policy", { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ scheduleEnabled: next }) });
    if (res.ok) setOn(next);
    setSaving(false);
  }
  return (
    <button type="button" role="switch" aria-checked={on} aria-label="Daily run at 13:00 UTC" onClick={toggle} disabled={saving} className="toggle h-10 px-4 text-[14px] disabled:cursor-wait">
      {saving ? "Saving…" : on ? "Daily Run On at 13:00 UTC" : "Daily Run Off"}
    </button>
  );
}
