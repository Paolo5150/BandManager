"use client";

import { useState } from "react";
import { updateBandName } from "@/lib/backend/bands";

export default function BandNameEditor({ initialName }: { initialName: string }) {
  const [name, setName] = useState(initialName);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving) return;
    setSaving(true);
    setError("");

    try {
      const result = await updateBandName(new FormData(event.currentTarget));
      if (result.error) {
        setError(result.error);
      } else if (result.name) {
        setName(result.name);
      } else {
        setError("Unable to update the band name. Please try again.");
      }
    } catch {
      setError("Unable to update the band name. Please try again.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="w-full max-w-sm">
      <form onSubmit={(event) => void submit(event)} className="flex items-end gap-2">
        <label className="min-w-0 flex-1 text-xs font-semibold text-[#303942]">
          Band name
          <input
            name="name"
            type="text"
            required
            maxLength={100}
            value={name}
            onChange={(event) => setName(event.target.value)}
            className="mt-1.5 h-10 w-full rounded-lg border border-[#ddd8d1] bg-white px-3 text-sm font-medium text-[#17202a] outline-none focus:border-[#ff6b35] focus:ring-2 focus:ring-[#ff6b35]/20"
          />
        </label>
        <button type="submit" disabled={saving} className="h-10 shrink-0 rounded-lg bg-[#ff6b35] px-4 text-sm font-semibold text-white disabled:opacity-50">
          {saving ? "Saving..." : "Save"}
        </button>
      </form>
      {error && <p role="alert" className="mt-2 max-w-sm whitespace-normal rounded-lg bg-[#fff4ed] px-3 py-2 text-xs font-medium normal-case tracking-normal text-[#a04420]">{error}</p>}
    </div>
  );
}
