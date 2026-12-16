"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { addUnavailability, type UnavailabilityMember } from "@/lib/backend/unavailability";
import LoadingSpinner from "../loading-spinner";

export default function AddUnavailability({ members, isAdmin, open, onClose }: { members: UnavailabilityMember[]; isAdmin: boolean; open: boolean; onClose: () => void }) {
  const router = useRouter();
  const [allDay, setAllDay] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [messageIsError, setMessageIsError] = useState(false);

  async function save(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving) return;
    setSaving(true);
    setMessage("");
    setMessageIsError(false);
    const form = event.currentTarget;
    const formData = new FormData(form);
    formData.set("allDay", String(allDay));
    if (allDay) formData.set("allDayEndDate", String(formData.get("allDayEndDate") ?? formData.get("startDate") ?? ""));
    const result = await addUnavailability(formData);
    if (result.error) {
      setMessage(result.error);
      setMessageIsError(true);
    } else {
      form.reset();
      setAllDay(true);
      setMessage("Unavailability added.");
      setMessageIsError(false);
      router.refresh();
    }
    setSaving(false);
  }

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/30 p-0 sm:items-center sm:p-5">
      <form onSubmit={(event) => void save(event)} className="w-full max-w-lg space-y-4 rounded-t-3xl bg-white p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] sm:rounded-3xl sm:p-7">
        <div className="flex items-center justify-between"><h2 className="text-xl font-semibold">Add unavailability</h2><button type="button" onClick={onClose} disabled={saving} className="flex h-10 w-10 items-center justify-center rounded-lg text-2xl text-[#69727d]" aria-label="Close">&times;</button></div>
        {isAdmin && members.length > 0 && (
          <label className="block text-sm font-medium text-[#303942]">
            Member
            <select name="membershipId" defaultValue={members[0].id} className="mt-2 h-11 w-full rounded-xl border border-[#ddd8d1] bg-white px-3 text-base">
              {members.map((member) => <option key={member.id} value={member.id}>{member.name}</option>)}
            </select>
          </label>
        )}
        <label className="flex items-center gap-3 rounded-xl border border-[#e8e1e9] bg-[#fcfbf9] px-3 py-3 text-sm font-semibold text-[#303942]">
          <input type="checkbox" checked={allDay} onChange={(event) => setAllDay(event.target.checked)} className="h-5 w-5 accent-[#ff6b35]" />
          All day
        </label>
        {allDay ? (
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="block text-sm font-medium text-[#303942]">First day<input name="startDate" type="date" required className="mt-2 h-11 w-full rounded-xl border border-[#ddd8d1] px-3 text-base" /></label>
            <label className="block text-sm font-medium text-[#303942]">Last day<input name="allDayEndDate" type="date" required className="mt-2 h-11 w-full rounded-xl border border-[#ddd8d1] px-3 text-base" /></label>
          </div>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="block text-sm font-medium text-[#303942]">Starts<input name="startDate" type="datetime-local" required className="mt-2 h-11 w-full rounded-xl border border-[#ddd8d1] px-3 text-base" /></label>
            <label className="block text-sm font-medium text-[#303942]">Ends<input name="endDate" type="datetime-local" required className="mt-2 h-11 w-full rounded-xl border border-[#ddd8d1] px-3 text-base" /></label>
          </div>
        )}
        {message && <p className={`rounded-xl px-4 py-3 text-sm ${messageIsError ? "bg-[#fff4ed] text-[#a04420]" : "bg-[#eefbf4] text-[#24734b]"}`} role={messageIsError ? "alert" : "status"}>{message}</p>}
        <button type="submit" disabled={saving} className="flex h-11 w-full items-center justify-center rounded-xl bg-[#ff6b35] font-semibold text-white disabled:opacity-50">
          {saving ? <LoadingSpinner label="Saving..." /> : "Save unavailability"}
        </button>
      </form>
    </div>
  );
}