"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { ConfirmButton } from "@/components/Confirm";

export function DisconnectButton() {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  async function disconnect() {
    setBusy(true);
    await fetch("/api/disconnect", { method: "POST" });
    router.push("/");
    router.refresh();
  }
  return (
    <ConfirmButton
      className="btn-danger"
      armedClassName="btn-danger"
      label="Disconnect and Delete My Data"
      confirmLabel="Delete Everything"
      message="This revokes Google access and deletes your data. Your mail and labels stay in Gmail."
      onConfirm={disconnect}
      busy={busy}
      busyLabel="Removing…"
    />
  );
}
