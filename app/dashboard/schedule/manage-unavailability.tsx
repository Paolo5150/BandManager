"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { deleteAllUnavailability, deleteUnavailability, type Unavailability } from "@/lib/backend/unavailability";
import { updateUnavailability } from "@/lib/backend/unavailability";
import { formatShortDateTime, getSydneyDateTimeParts } from "@/lib/date-format";
import LoadingSpinner from "../loading-spinner";
import { PencilIcon, TrashIcon } from "../icons";

function localValue(value: string) {
  const parts = getSydneyDateTimeParts(value);
  return `${parts.date}T${parts.time}`;
}

const monthFormatter = new Intl.DateTimeFormat("en-AU", {
  month: "long",
  year: "numeric",
  timeZone: "Australia/Sydney",
});

function monthKey(value: string) {
  return getSydneyDateTimeParts(value).date.slice(0, 7);
}

function monthLabel(key: string) {
  return monthFormatter.format(new Date(`${key}-01T00:00:00Z`));
}

export default function ManageUnavailability({ entries, membershipId, isAdmin }: { entries: Unavailability[]; membershipId: string; isAdmin: boolean }) {
  const router = useRouter();
  const visibleEntries = isAdmin ? entries : entries.filter((entry) => entry.membership_id === membershipId);
  const [editing, setEditing] = useState<Unavailability | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [message, setMessage] = useState("");
  const [bulkBusyId, setBulkBusyId] = useState<string | null>(null);

  const groups = [...new Map(visibleEntries.map((entry) => [entry.membership_id, {
    id: entry.membership_id,
    name: entry.member_name,
    entries: visibleEntries.filter((item) => item.membership_id === entry.membership_id).sort((a, b) => a.start_date.localeCompare(b.start_date)),
  }])).values()].map((group) => ({
    ...group,
    months: [...new Map(group.entries.map((entry) => [monthKey(entry.start_date), {
      key: monthKey(entry.start_date),
      entries: group.entries.filter((item) => monthKey(item.start_date) === monthKey(entry.start_date)),
    }])).values()].sort((a, b) => a.key.localeCompare(b.key)),
  }));

  async function remove(entry: Unavailability) {
    if (busyId || !window.confirm(`Remove ${entry.member_name}'s unavailability?`)) return;
    setBusyId(entry.id);
    const data = new FormData();
    data.set("id", entry.id);
    const result = await deleteUnavailability(data);
    if (result.error) setMessage(result.error);
    else router.refresh();
    setBusyId(null);
  }

  async function save(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!editing) return;
    setBusyId(editing.id);
    setMessage("");
    const data = new FormData(event.currentTarget);
    data.set("id", editing.id);
    const result = await updateUnavailability(data);
    if (result.error) setMessage(result.error);
    else { setEditing(null); router.refresh(); }
    setBusyId(null);
  }

  async function removeAll(group: { id: string; name: string }) {
    if (bulkBusyId || !window.confirm(`Remove all unavailability for ${group.name}? This cannot be undone.`)) return;
    setBulkBusyId(group.id);
    setMessage("");
    const result = await deleteAllUnavailability(group.id);
    if (result.error) setMessage(result.error);
    else router.refresh();
    setBulkBusyId(null);
  }

  return (
    <details className="mt-3 rounded-2xl border border-[#e8e1e9] bg-white shadow-sm">
      <summary className="flex cursor-pointer list-none items-center justify-between gap-3 px-4 py-4 text-xl font-bold tracking-tight text-[#17202a] [&::-webkit-details-marker]:hidden sm:px-5 sm:text-2xl">
        <span>Manage unavailability <span className="ml-1 text-sm font-normal text-[#69727d]">({visibleEntries.length})</span></span>
        <span className="text-xl font-normal text-[#69727d]">⌄</span>
      </summary>
      <div className="space-y-2 border-t border-[#eee9e3] px-4 py-4 sm:px-5">
        {!visibleEntries.length && <p className="text-sm text-[#69727d]">No unavailability has been added.</p>}
        {groups.map((group) => (
          <details key={group.id} className="rounded-xl border border-[#eee9e3] bg-[#fcfbf9]">
            <summary className="flex cursor-pointer list-none items-center justify-between gap-3 px-3 py-3 text-sm font-semibold text-[#303942] [&::-webkit-details-marker]:hidden">
              <span>{group.name} <span className="font-normal text-[#69727d]">({group.entries.length})</span></span>
              {(isAdmin || group.id === membershipId) && <button type="button" onClick={(event) => { event.preventDefault(); void removeAll(group); }} disabled={bulkBusyId !== null} className="rounded-lg border border-[#e7b4a7] bg-[#fff4ed] px-2.5 py-1.5 text-xs font-semibold text-[#a04420] disabled:opacity-50">{bulkBusyId === group.id ? <LoadingSpinner label="Deleting..." /> : "Delete all"}</button>}
            </summary>
            <div className="space-y-3 border-t border-[#eee9e3] p-2">
              {group.months.map((month) => (
                <details key={month.key} className="rounded-lg border border-[#eee9e3] bg-white">
                  <summary className="flex cursor-pointer list-none items-center justify-between gap-3 px-3 py-2.5 text-sm font-semibold text-[#303942] [&::-webkit-details-marker]:hidden">
                    <span>{monthLabel(month.key)} <span className="font-normal text-[#69727d]">({month.entries.length})</span></span>
                    <span className="text-base font-normal text-[#69727d]">⌄</span>
                  </summary>
                  <div className="space-y-2 border-t border-[#eee9e3] p-2">
                    {month.entries.map((entry) => (
                      <div key={entry.id} className="flex items-center justify-between gap-3 rounded-lg border border-[#eee9e3] bg-[#fcfbf9] px-3 py-3">
                        <span className="min-w-0 text-sm"><b className="block truncate text-[#17202a]">{formatShortDateTime(entry.start_date)}</b><span className="text-xs text-[#69727d]">to {formatShortDateTime(entry.end_date)}</span></span>
                        <span className="flex shrink-0 gap-1"><button type="button" onClick={() => { setMessage(""); setEditing(entry); }} className="flex h-9 w-9 items-center justify-center rounded-lg text-[#285f9e] hover:bg-[#f5f8fc]" aria-label={`Edit ${entry.member_name}'s unavailability`} title="Edit unavailability"><PencilIcon className="h-4 w-4" /></button><button type="button" onClick={() => void remove(entry)} disabled={busyId !== null || bulkBusyId !== null} className="flex h-9 w-9 items-center justify-center rounded-lg text-[#a04420] hover:bg-[#fff4ed] disabled:opacity-50" aria-label={`Remove ${entry.member_name}'s unavailability`} title="Remove unavailability">{busyId === entry.id ? <LoadingSpinner label="" /> : <TrashIcon className="h-4 w-4" />}</button></span>
                      </div>
                    ))}
                  </div>
                </details>
              ))}
            </div>
          </details>
        ))}
      </div>
      {editing && <div className="border-t border-[#eee9e3] px-4 py-4 sm:px-5"><form onSubmit={(event) => void save(event)} className="space-y-3"><p className="text-sm font-semibold text-[#17202a]">Edit {editing.member_name}&apos;s unavailability</p><div className="grid gap-3 sm:grid-cols-2"><label className="text-sm font-medium">Starts<input name="startDate" type="datetime-local" defaultValue={localValue(editing.start_date)} required className="mt-1.5 h-11 w-full rounded-xl border px-3 text-base" /></label><label className="text-sm font-medium">Ends<input name="endDate" type="datetime-local" defaultValue={localValue(editing.end_date)} required className="mt-1.5 h-11 w-full rounded-xl border px-3 text-base" /></label></div>{message && <p className="text-sm text-[#a04420]" role="alert">{message}</p>}<div className="flex gap-2"><button type="submit" disabled={busyId !== null} className="flex h-10 flex-1 items-center justify-center rounded-lg bg-[#ff6b35] text-sm font-semibold text-white disabled:opacity-50">{busyId === editing.id ? <LoadingSpinner label="Saving..." /> : "Save changes"}</button><button type="button" onClick={() => setEditing(null)} className="h-10 rounded-lg bg-[#f5f2ee] px-4 text-sm font-semibold">Cancel</button></div></form></div>}
    </details>
  );
}