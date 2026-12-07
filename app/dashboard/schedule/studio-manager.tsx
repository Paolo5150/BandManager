"use client";

import { useEffect, useState } from "react";
import {
  deleteStudio,
  deleteStudioSlot,
  updateStudio,
  type Studio,
  type StudioSlot,
} from "@/lib/backend/studios";
import LoadingSpinner from "../loading-spinner";
import { ChevronDownIcon, PencilIcon, TrashIcon } from "../icons";

const weekdays = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

function slotDateLabel(date: string) {
  return new Intl.DateTimeFormat("en-AU", {
    weekday: "long",
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(`${date}T00:00:00Z`));
}

function slotLabel(slot: StudioSlot) {
  return slot.weekday !== null
    ? `Every ${weekdays[slot.weekday] ?? "weekday"}`
    : slot.slot_date
      ? slotDateLabel(slot.slot_date)
      : "Availability";
}

function EditStudioDetailsForm({
  studio,
  onCancel,
  onSaved,
  onError,
}: {
  studio: Studio;
  onCancel: () => void;
  onSaved: (studio: Omit<Studio, "slots">) => void;
  onError: (message: string) => void;
}) {
  const [saving, setSaving] = useState(false);

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving) return;
    setSaving(true);
    onError("");
    const form = event.currentTarget;
    const result = await updateStudio(studio.id, new FormData(form));
    if (result.error) onError(result.error);
    else if (result.studio) {
      onSaved(result.studio);
      return;
    }
    else onError("Unable to update studio details. Please try again.");
    setSaving(false);
  }

  return (
    <form onSubmit={(event) => void submit(event)} className="mt-3 space-y-3 rounded-xl border border-[#e8e1d9] bg-white p-3">
      <label className="block text-sm font-medium text-[#303942]">
        Studio name
        <input name="name" type="text" required maxLength={100} defaultValue={studio.name} className="mt-1.5 h-10 w-full rounded-lg border border-[#ddd8d1] bg-white px-3" />
      </label>
      <label className="block text-sm font-medium text-[#303942]">
        Location <span className="font-normal text-[#69727d]">(optional)</span>
        <input name="location" type="text" defaultValue={studio.location ?? ""} className="mt-1.5 h-10 w-full rounded-lg border border-[#ddd8d1] bg-white px-3" />
      </label>
      <label className="block text-sm font-medium text-[#303942]">
        Notes <span className="font-normal text-[#69727d]">(optional)</span>
        <textarea name="notes" rows={3} defaultValue={studio.notes ?? ""} className="mt-1.5 block w-full rounded-lg border border-[#ddd8d1] bg-white px-3 py-2" />
      </label>
      <div className="flex justify-end gap-2">
        <button type="button" onClick={onCancel} disabled={saving} className="h-10 rounded-lg border border-[#ddd8d1] px-4 text-sm font-semibold text-[#303942] hover:bg-[#f8f5f1] disabled:opacity-50">
          Cancel
        </button>
        <button type="submit" disabled={saving} className="flex h-10 min-w-32 items-center justify-center rounded-lg bg-[#ff6b35] px-4 text-sm font-semibold text-white disabled:cursor-not-allowed disabled:opacity-50">
          {saving ? <LoadingSpinner label="Saving..." /> : "Save details"}
        </button>
      </div>
    </form>
  );
}

export default function StudioManager({
  initialStudios,
  isAdmin,
  loadError,
}: {
  initialStudios: Studio[];
  isAdmin: boolean;
  loadError?: string;
}) {
  const [studios, setStudios] = useState(initialStudios);
  const [message, setMessage] = useState("");
  const [removingId, setRemovingId] = useState<string | null>(null);
  const [editingStudioId, setEditingStudioId] = useState<string | null>(null);

  useEffect(() => {
    setStudios(initialStudios);
  }, [initialStudios]);

  if (!isAdmin) return null;

  async function removeStudio(studio: Studio) {
    if (removingId || !window.confirm(`Remove "${studio.name}" and all its availability?`)) return;
    setRemovingId(studio.id);
    setMessage("");
    const result = await deleteStudio(studio.id);
    if (result.error) setMessage(result.error);
    else setStudios((current) => current.filter((entry) => entry.id !== studio.id));
    setRemovingId(null);
  }

  async function removeSlot(studioId: string, slotId: string) {
    if (removingId) return;
    setRemovingId(slotId);
    setMessage("");
    const result = await deleteStudioSlot(studioId, slotId);
    if (result.error) setMessage(result.error);
    else setStudios((current) => current.map((studio) => studio.id === studioId
      ? { ...studio, slots: studio.slots.filter((slot) => slot.id !== slotId) }
      : studio));
    setRemovingId(null);
  }

  function updateStudioDetails(updatedStudio: Omit<Studio, "slots">) {
    setStudios((current) => current.map((studio) => studio.id === updatedStudio.id
      ? {
        ...studio,
        ...updatedStudio,
        slots: studio.slots.map((slot) => ({ ...slot, studio_name: updatedStudio.name })),
      }
      : studio).sort((a, b) => a.name.localeCompare(b.name)));
    setEditingStudioId(null);
  }

  return (
    <section className="mt-8 rounded-2xl border border-[#e8e1d9] bg-white p-4 shadow-sm sm:p-5">
      <div>
        <h2 className="text-xl font-bold tracking-tight text-[#17202a] sm:text-2xl">Studio availability</h2>
        <p className="mt-1 text-sm leading-6 text-[#566270]">Manage studios and their existing availability here. Use the Add button above to add studio time.</p>
      </div>
      {studios.length ? (
        <div className="mt-4 space-y-3">
          {studios.map((studio) => (
            <div key={studio.id}>
              <details className="group overflow-hidden rounded-xl border border-[#e8e1d9] bg-[#fcfbf9]">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-3 px-4 py-4 transition-colors hover:bg-white/70 group-open:bg-[#f8f5f1] [&::-webkit-details-marker]:hidden">
                  <span className="min-w-0">
                    <span className="block break-words font-bold text-[#17202a]">{studio.name}</span>
                    {studio.location && <span className="mt-1 block text-sm font-normal text-[#303942]">{studio.location}</span>}
                  </span>
                  <ChevronDownIcon className="h-5 w-5 shrink-0 text-[#69727d] transition-transform group-open:rotate-180" />
                </summary>
                <div className="border-t border-[#e8e1d9] px-4 pb-4">
                  {editingStudioId === studio.id ? (
                    <EditStudioDetailsForm
                      studio={studio}
                      onCancel={() => setEditingStudioId(null)}
                      onSaved={updateStudioDetails}
                      onError={setMessage}
                    />
                  ) : (
                    <>
                      {studio.notes && <p className="pt-3 whitespace-pre-wrap text-sm leading-5 text-[#566270]">{studio.notes}</p>}
                    </>
                  )}

                  {studio.slots.length ? (
                    <ul className="mt-3 space-y-2">
                      {studio.slots.map((slot) => (
                        <li key={slot.id} className="flex items-center justify-between gap-3 rounded-lg border border-[#e8e1d9] bg-white px-3 py-2.5">
                          <div className="min-w-0 text-sm">
                            <p className="font-semibold text-[#17202a]">{slotLabel(slot)} <span className="font-normal text-[#566270]">· {slot.start_time.slice(0, 5)}–{slot.end_time.slice(0, 5)}</span></p>
                            <p className="mt-0.5 text-xs text-[#566270]">{slot.room_name || "Room not specified"}</p>
                          </div>
                          <button type="button" onClick={() => void removeSlot(studio.id, slot.id)} disabled={removingId !== null} aria-label={removingId === slot.id ? `Removing ${slotLabel(slot)} availability` : `Remove ${slotLabel(slot)} availability`} className="flex h-10 w-10 shrink-0 items-center justify-center rounded-md text-[#a04420] hover:bg-[#fff1e9] disabled:opacity-50">
                            {removingId === slot.id ? <LoadingSpinner label="" /> : <TrashIcon className="h-5 w-5" />}
                          </button>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p className="mt-3 text-sm text-[#69727d]">No availability added yet.</p>
                  )}
                  <div className="mt-4 flex justify-end border-t border-[#e8e1d9] pt-3">
                    <div className="flex gap-2">
                      {editingStudioId !== studio.id && (
                        <button type="button" onClick={() => { setMessage(""); setEditingStudioId(studio.id); }} disabled={editingStudioId !== null} aria-label={`Edit ${studio.name} details`} title="Edit studio details" className="flex h-10 w-10 items-center justify-center rounded-lg border border-[#e8e1d9] bg-white text-[#566270] hover:bg-[#f8f5f1] disabled:cursor-not-allowed disabled:opacity-50">
                          <PencilIcon className="h-5 w-5" />
                        </button>
                      )}
                      <button type="button" onClick={() => void removeStudio(studio)} disabled={removingId !== null} aria-label={removingId === studio.id ? `Removing ${studio.name} studio` : `Remove ${studio.name} studio and its availability`} title="Delete studio" className="flex h-10 w-10 items-center justify-center rounded-lg border border-[#f1d0c2] bg-[#fff8f4] text-[#a04420] hover:bg-[#fff1e9] disabled:opacity-50">
                        {removingId === studio.id ? <LoadingSpinner label="" /> : <TrashIcon className="h-5 w-5" />}
                      </button>
                    </div>
                  </div>
                </div>
              </details>
            </div>
          ))}
        </div>
      ) : (
        <p className="mt-4 rounded-xl border border-dashed border-[#d9d1c9] bg-white px-4 py-6 text-center text-sm text-[#69727d]">No studios yet. Add one to set studio availability.</p>
      )}
    </section>
  );
}
