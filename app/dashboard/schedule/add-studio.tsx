"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { createStudio } from "@/lib/backend/studios";
import LoadingSpinner from "../loading-spinner";

export default function AddStudio({ open, onClose }: { open: boolean; onClose: () => void }) {
  const router = useRouter();
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving) return;
    setSaving(true);
    setMessage("");
    const result = await createStudio(new FormData(event.currentTarget));
    if (result.error) setMessage(result.error);
    else {
      onClose();
      router.refresh();
    }
    setSaving(false);
  }

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/30 p-0 sm:items-center sm:p-5">
      <form onSubmit={(event) => void submit(event)} className="w-full max-w-lg space-y-4 rounded-t-3xl bg-white p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] sm:rounded-3xl sm:p-7">
        <div className="flex items-center justify-between"><h2 className="text-2xl font-semibold">Add studio</h2><button type="button" onClick={onClose} disabled={saving} className="px-2 text-2xl" aria-label="Close">&times;</button></div>
        <label className="block text-sm font-medium text-[#303942]">Studio name<input name="name" type="text" required maxLength={100} className="mt-1.5 h-11 w-full rounded-xl border px-3 text-base" /></label>
        <label className="block text-sm font-medium text-[#303942]">Location <span className="font-normal text-[#69727d]">(optional)</span><input name="location" className="mt-1.5 h-11 w-full rounded-xl border px-3 text-base" /></label>
        <label className="block text-sm font-medium text-[#303942]">Notes <span className="font-normal text-[#69727d]">(optional)</span><textarea name="notes" rows={3} className="mt-1.5 block w-full rounded-xl border px-3 py-2 text-base" /></label>
        {message && <p className="rounded-xl bg-[#fff4ed] px-4 py-3 text-sm text-[#a04420]" role="alert">{message}</p>}
        <button type="submit" disabled={saving} className="flex h-11 w-full items-center justify-center rounded-xl bg-[#ff6b35] font-semibold text-white disabled:opacity-50">{saving ? <LoadingSpinner label="Saving..." /> : "Save studio"}</button>
      </form>
    </div>
  );
}