"use client";

import { Upload } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";

export function Restore() {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const send = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const input = e.target, file = input.files?.[0];
    if (!file) return;
    if (window.confirm("Replace all data with this backup? Entries made after the backup was taken will be lost.")) {
      setBusy(true);
      try {
        const reply = await fetch("/api/backup", { method: "POST", body: file, headers: { "Content-Type": "application/json" } });
        const result = (await reply.json()) as { ok?: string; error?: string };
        setMessage({ ok: reply.ok, text: result.ok ?? result.error ?? "The backup could not be restored." });
        if (reply.ok) router.refresh();
      } catch {
        setMessage({ ok: false, text: "The backup could not be restored. Please try again." });
      }
      setBusy(false);
    }
    input.value = "";
  };
  return (
    <>
      <p className="mb-4 text-sm text-slate-600">Choose a file made with Download backup. Your own administrator account must be in it.</p>
      <label className="b-ghost cursor-pointer !rounded-xl !py-3">
        <Upload size={15} /> {busy ? "Restoring..." : "Choose backup file"}
        <input type="file" accept=".json,application/json" className="sr-only" disabled={busy} onChange={send} />
      </label>
      {message && <p role="status" className={`mt-3 text-sm font-bold ${message.ok ? "text-teal" : "text-rust"}`}>{message.text}</p>}
    </>
  );
}
