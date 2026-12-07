"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { addStudioSlot, type Studio, type StudioSlot } from "@/lib/backend/studios";
import LoadingSpinner from "../loading-spinner";

const weekdays = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

export default function AddStudioSlot({ studios, open, onClose, onAdded }: { studios: Studio[]; open: boolean; onClose: () => void; onAdded: (slot: StudioSlot) => void }) {
  const router = useRouter();
  const [slotType, setSlotType] = useState<"weekly" | "date">("weekly");
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving) return;
    setSaving(true);
    setMessage("");
    const form = event.currentTarget;
    const result = await addStudioSlot(new FormData(form));
    if (result.error) setMessage(result.error);
    else if (result.slot) {
      form.reset();
      setSlotType("weekly");
      onAdded(result.slot);
      onClose();
      router.refresh();
    }
    setSaving(false);
  }

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/30 p-0 sm:items-center sm:p-5">
      <form onSubmit={(event) => void submit(event)} className="w-full max-w-lg space-y-4 rounded-t-3xl bg-white p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] sm:rounded-3xl sm:p-7">
        <div className="flex items-center justify-between"><h2 className="text-2xl font-semibold">Add studio time</h2><button type="button" onClick={onClose} disabled={saving} className="px-2 text-2xl" aria-label="Close">&times;</button></div>
        {!studios.length ? <p className="rounded-xl bg-[#fff4ed] px-4 py-3 text-sm text-[#a04420]">Add a studio in Manage studio availability before adding studio time.</p> : <>
          <label className="block text-sm font-medium text-[#303942]">Studio<select name="studioId" required className="mt-1.5 h-11 w-full rounded-xl border bg-white px-3 text-base"><option value="">Choose a studio</option>{studios.map((studio) => <option key={studio.id} value={studio.id}>{studio.name}{studio.location ? ` — ${studio.location}` : ""}</option>)}</select></label>
          <label className="block text-sm font-medium text-[#303942]">Repeats<select name="slotType" value={slotType} onChange={(event) => setSlotType(event.target.value as "weekly" | "date")} className="mt-1.5 h-11 w-full rounded-xl border bg-white px-3 text-base"><option value="weekly">Every week</option><option value="date">Specific date</option></select></label>
          {slotType === "weekly" ? <label className="block text-sm font-medium text-[#303942]">Weekday<select name="weekday" className="mt-1.5 h-11 w-full rounded-xl border bg-white px-3 text-base">{weekdays.map((day, index) => <option key={day} value={index}>{day}</option>)}</select></label> : <label className="block text-sm font-medium text-[#303942]">Date<input name="slotDate" type="date" required className="mt-1.5 h-11 w-full rounded-xl border px-3 text-base" /></label>}
          <label className="block text-sm font-medium text-[#303942]">Room name <span className="font-normal text-[#69727d]">(optional)</span><input name="roomName" maxLength={100} className="mt-1.5 h-11 w-full rounded-xl border px-3 text-base" /></label>
          <div className="grid grid-cols-2 gap-3"><label className="block text-sm font-medium text-[#303942]">Starts<input name="startTime" type="time" required className="mt-1.5 h-11 w-full rounded-xl border px-3 text-base" /></label><label className="block text-sm font-medium text-[#303942]">Ends<input name="endTime" type="time" required className="mt-1.5 h-11 w-full rounded-xl border px-3 text-base" /></label></div>
        </>}
        {message && <p className="rounded-xl bg-[#fff4ed] px-4 py-3 text-sm text-[#a04420]" role="alert">{message}</p>}
        <button type="submit" disabled={saving || !studios.length} className="flex h-11 w-full items-center justify-center rounded-xl bg-[#ff6b35] font-semibold text-white disabled:opacity-50">{saving ? <LoadingSpinner label="Saving..." /> : "Save studio time"}</button>
      </form>
    </div>
  );
}