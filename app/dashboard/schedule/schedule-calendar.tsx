"use client";

import { useRef, useState, type InputHTMLAttributes } from "react";
import {
  createScheduleEvent,
  getEventCharges,
  deleteScheduleEvent,
  saveEventMemberCharges,
  sendScheduleReminder,
  sendScheduleUpdateNotification,
  updateScheduleEvent,
  type ScheduleEvent,
  type ScheduleMember,
  type ScheduleUnavailability,
} from "@/lib/backend/schedule";
import type { Studio, StudioSlot } from "@/lib/backend/studios";
import type { Unavailability, UnavailabilityAccess, UnavailabilityMember } from "@/lib/backend/unavailability";
import WaitingConfirmationModal from "./waiting-confirmation-modal";
import StudioManager from "./studio-manager";
import LoadingSpinner from "../loading-spinner";
import FullScheduleCalendar from "./full-calendar";
import OpenInMapsLink from "../open-in-maps-link";
import AddUnavailability from "./add-unavailability";
import AddStudioSlot from "./add-studio-slot";
import AddStudio from "./add-studio";
import ManageUnavailability from "./manage-unavailability";
import { formatEventDateTime as formatEventDate, formatEventTime, getSydneyDateTimeParts } from "@/lib/date-format";

const currencyFormatter = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
});
// text-base (16px) stops iOS Safari zooming the page when a field is focused
const fieldClass =
  "block h-11 w-full min-w-0 max-w-full rounded-xl border bg-white px-3 text-base";

// Native date/time input with a visible icon. On iOS the native control ignores
// width and has no icon, so we reset appearance, constrain width, draw our own
// icon, and stretch the (invisible) native picker indicator over the whole field
// so tapping anywhere opens the picker.
function PickerInput({
  label,
  icon,
  className = "",
  ...props
}: {
  label: string;
  icon: "calendar" | "clock";
} & InputHTMLAttributes<HTMLInputElement>) {
  return (
    <label className="block min-w-0 text-sm font-medium text-[#303942]">
      {label}
      <div className="relative mt-1.5 min-w-0">
        <input
          {...props}
          className={`${fieldClass} appearance-none pr-10 text-left [&::-webkit-calendar-picker-indicator]:absolute [&::-webkit-calendar-picker-indicator]:inset-0 [&::-webkit-calendar-picker-indicator]:h-full [&::-webkit-calendar-picker-indicator]:w-full [&::-webkit-calendar-picker-indicator]:cursor-pointer [&::-webkit-calendar-picker-indicator]:opacity-0 [&::-webkit-date-and-time-value]:min-h-[1.5em] [&::-webkit-date-and-time-value]:text-left ${className}`}
        />
        <svg
          aria-hidden="true"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          className="pointer-events-none absolute right-3 top-1/2 h-5 w-5 -translate-y-1/2 text-[#69727d]"
        >
          {icon === "calendar" ? (
            <>
              <rect x="3" y="4" width="18" height="18" rx="2" />
              <path d="M16 2v4M8 2v4M3 10h18" />
            </>
          ) : (
            <>
              <circle cx="12" cy="12" r="10" />
              <path d="M12 6v6l4 2" />
            </>
          )}
        </svg>
      </div>
    </label>
  );
}

export default function ScheduleCalendar({
  events,
  members,
  isAdmin,
  waitingConfirmations,
  unavailability,
  studios,
  studioError,
  unavailabilityMembers,
  unavailabilityAccess,
}: {
  events: ScheduleEvent[];
  members: ScheduleMember[];
  isAdmin: boolean;
  waitingConfirmations: ScheduleEvent[];
  unavailability: ScheduleUnavailability[];
  studios: Studio[];
  studioError?: string;
  unavailabilityMembers: UnavailabilityMember[];
  unavailabilityAccess: UnavailabilityAccess | null;
}) {
  const [managedStudios, setManagedStudios] = useState(studios);
  const [isOpen, setIsOpen] = useState(false);
  const [addMenuOpen, setAddMenuOpen] = useState(false);
  const [addUnavailabilityOpen, setAddUnavailabilityOpen] = useState(false);
  const [addStudioSlotOpen, setAddStudioSlotOpen] = useState(false);
  const [addStudioOpen, setAddStudioOpen] = useState(false);
  const [message, setMessage] = useState("");
  const statusActionId = useRef(0);
  const [selectedEvent, setSelectedEvent] = useState<ScheduleEvent | null>(
    null,
  );
  const [reviewEvent, setReviewEvent] = useState<ScheduleEvent | null>(null);
  const [isEditing, setIsEditing] = useState(false);
  // membership_id -> amount in dollars (as typed)
  const [chargeInputs, setChargeInputs] = useState<Record<string, string>>({});
  const [addChargeInputs, setAddChargeInputs] = useState<Record<string, string>>({});
  const [addCostInput, setAddCostInput] = useState("");
  const [chargesLoading, setChargesLoading] = useState(false);
  const [eventSaving, setEventSaving] = useState(false);
  const [editSaving, setEditSaving] = useState(false);
  const [deleteAction, setDeleteAction] = useState<"event" | "series" | null>(null);
  const [reminderSending, setReminderSending] = useState(false);
  const [editScope, setEditScope] = useState<"instance" | "series">("instance");
  const [selectedDate, setSelectedDate] = useState("");
  const [eventType, setEventType] = useState<"practice" | "gig">("practice");
  const [selectedStudioId, setSelectedStudioId] = useState("");
  const [eventLocation, setEventLocation] = useState("");
  const [repeatWeeks, setRepeatWeeks] = useState("0");
  const [repeatIndefinitely, setRepeatIndefinitely] = useState(true);
  const [eventHasCost, setEventHasCost] = useState(false);
  const [notifyEditMembers, setNotifyEditMembers] = useState(true);
  const [notifyMembers, setNotifyMembers] = useState(true);
  const addChargeTotalCents = members.reduce((sum, member) => sum + Math.round((Number(addChargeInputs[member.id]) || 0) * 100), 0);
  const addExpectedCostCents = Math.round((Number(addCostInput) || 0) * 100);
  const editChargeTotalCents = members.reduce((sum, member) => sum + Math.round((Number(chargeInputs[member.id]) || 0) * 100), 0);
  const editExpectedCostCents = Math.round(Number(selectedEvent?.cost_cents) || 0);

  async function submit(formData: FormData) {
    const actionId = ++statusActionId.current;
    setEventSaving(true);
    setMessage("");
    const hasCost = formData.get("hasCost") === "true";
    const cost = Math.round((Number(formData.get("costCents") ?? 0) || 0) * 100);
    const charges = Array.from(formData.entries()).filter(([key]) => key.startsWith("charge_")).reduce((sum, [, value]) => sum + Math.round((Number(value) || 0) * 100), 0);
    if (hasCost && charges !== cost) {
      if (actionId === statusActionId.current) setMessage(`Member charges must add up to the event cost. Current total: $${(charges / 100).toFixed(2)}.`);
      setEventSaving(false);
      return;
    }
    const result = await createScheduleEvent(formData);
    if (actionId === statusActionId.current && result.error) setMessage(result.error);
    else if (actionId === statusActionId.current) {
      setMessage(result.notificationWarning ? `Event added. ${result.notificationWarning}` : result.notificationSent ? "Event added and band members notified." : "Event added.");
      setIsOpen(false);
    }
    setEventSaving(false);
  }

  async function startEdit(event: ScheduleEvent) {
    setIsOpen(false);
    setSelectedEvent(event);
    setMessage("");
    setEditScope("instance");
    setNotifyEditMembers(true);
    setChargeInputs({});
    setChargesLoading(true);
    setIsEditing(true);
    const charges = await getEventCharges(event.id);
    const inputs: Record<string, string> = {};
    for (const charge of charges) {
      if (charge.membership_id)
        inputs[charge.membership_id] = (charge.amount_cents / 100).toFixed(2);
    }
    setChargeInputs(inputs);
    setChargesLoading(false);
  }

  async function saveEdit(formData: FormData) {
    setEditSaving(true);
    setMessage("");
    if (!isAdmin) {
      const result = await updateScheduleEvent(formData);
      if (result.error) {
        setMessage(result.error);
        setEditSaving(false);
        return;
      }
      setSelectedEvent(null);
      setIsEditing(false);
      setMessage("Event notes updated.");
      setEditSaving(false);
      return;
    }
    const cost = Math.round(
      (Number(formData.get("costCents") ?? 0) || 0) * 100,
    );
    const total = members.reduce(
      (sum, member) =>
        sum + Math.round((Number(chargeInputs[member.id]) || 0) * 100),
      0,
    );
    if (total !== cost) {
      setMessage(
          `Member charges must add up to the event cost. Current total: $${(total / 100).toFixed(2)}.`,
      );
      setEditSaving(false);
      return;
    }
    const result = await updateScheduleEvent(formData);
    if (result.error) {
      setMessage(result.error);
      setEditSaving(false);
      return;
    }
    const chargesResult = await saveEventMemberCharges(formData);
    if (chargesResult.error) {
      setMessage(chargesResult.error);
      setEditSaving(false);
      return;
    }
    let notificationMessage = "Event updated.";
    if (formData.get("notifyMembers") === "true") {
      const notificationResult = await sendScheduleUpdateNotification(formData);
      if (notificationResult.warning) notificationMessage = `Event updated. ${notificationResult.warning}`;
      else if (notificationResult.sent) notificationMessage = "Event updated and band members notified.";
    }
    setSelectedEvent(null);
    setIsEditing(false);
    setMessage(notificationMessage);
    setEditSaving(false);
  }

  function editEventForm() {
    if (!selectedEvent) return null;
    const start = getSydneyDateTimeParts(selectedEvent.starts_at);
    const end = getSydneyDateTimeParts(selectedEvent.ends_at);
    const date = start.date;
    return (
      <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/30 p-0 sm:items-center sm:p-5">
        <form
          onSubmit={(event) => {
            event.preventDefault();
            void saveEdit(new FormData(event.currentTarget));
          }}
          className="max-h-[92vh] w-full max-w-lg space-y-4 overflow-y-auto overflow-x-hidden rounded-t-3xl bg-white p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] sm:rounded-3xl sm:p-7"
        >
          <input type="hidden" name="eventId" value={selectedEvent.id} />
          {isAdmin && selectedEvent.series_id && (
            <input
              type="hidden"
              name="seriesId"
              value={selectedEvent.series_id}
            />
          )}
          <div className="flex items-center justify-between">
            <h2 className="text-2xl font-semibold">Edit event</h2>
            <button
              type="button"
              onClick={() => setIsEditing(false)}
              className="px-2 text-2xl"
              aria-label="Close"
            >
              &times;
            </button>
          </div>
          {isAdmin && <label className="flex items-center gap-3 rounded-xl border border-[#e8e1e9] bg-white px-4 py-3 text-sm font-medium text-[#303942]"><input name="notifyMembers" type="checkbox" value="true" checked={notifyEditMembers} onChange={(event) => setNotifyEditMembers(event.target.checked)} className="h-5 w-5 accent-[#ff6b35]" />Send update notification to band members</label>}
          {selectedEvent.series_id && (
            <div className="flex gap-4 text-sm">
              <label className="flex items-center gap-2">
                <input
                  type="radio"
                  name="editScope"
                  value="instance"
                  checked={editScope === "instance"}
                  onChange={() => setEditScope("instance")}
                />
                <span>This event</span>
              </label>
              <label className="flex items-center gap-2">
                <input
                  type="radio"
                  name="editScope"
                  value="series"
                  checked={editScope === "series"}
                  onChange={() => setEditScope("series")}
                />
                <span>Entire series</span>
              </label>
            </div>
          )}
          {isAdmin && (
            <>
              <label className="block text-sm font-medium text-[#303942]">
                Type
                <select name="type" defaultValue={selectedEvent.type} className={`${fieldClass} mt-1.5`}>
                  <option value="practice">Practice</option>
                  <option value="gig">Gig</option>
                </select>
              </label>
              <label className="block text-sm font-medium text-[#303942]">
                Title
                <input name="title" defaultValue={selectedEvent.title} className={`${fieldClass} mt-1.5`} />
              </label>
              <label className="block text-sm font-medium text-[#303942]">
                Total cost
                <input name="costCents" type="number" inputMode="decimal" step="0.01" defaultValue={selectedEvent.cost_cents ? selectedEvent.cost_cents / 100 : 0} className={`${fieldClass} mt-1.5`} />
              </label>
              <details className="rounded-xl border border-[#e8e1e9] p-4">
                <summary className="cursor-pointer text-sm font-semibold text-[#303942]">Member charges</summary>
                {chargesLoading ? <p className="mt-4 text-sm text-[#69727d]">Loading charges...</p> : <div className="mt-4 space-y-3">{members.map((member) => (
                  <label key={member.id} className="grid grid-cols-[minmax(0,1fr)_7rem] items-center gap-3 text-sm">
                    <span className="truncate">{member.name}</span>
                    <input name={`charge_${member.id}`} type="number" inputMode="decimal" min="0" step="0.01" value={chargeInputs[member.id] ?? "0"} onChange={(event) => setChargeInputs((prev) => ({ ...prev, [member.id]: event.target.value }))} className="h-10 w-full min-w-0 rounded-lg border px-3 text-base" />
                  </label>
                ))}</div>}
                {!chargesLoading && <p className={`mt-4 text-sm font-semibold ${editChargeTotalCents === editExpectedCostCents ? "text-[#24734b]" : "text-[#a04420]"}`}>Current total: ${(editChargeTotalCents / 100).toFixed(2)} / ${(editExpectedCostCents / 100).toFixed(2)}</p>}
              </details>
              <PickerInput label="Date" icon="calendar" name="date" type="date" defaultValue={date} required />
              <div className="grid grid-cols-2 gap-3">
                <PickerInput label="Starts" icon="clock" name="startsAt" type="time" defaultValue={start.time} required />
                <PickerInput label="Ends" icon="clock" name="endsAt" type="time" defaultValue={end.time} required />
              </div>
              <label className="block text-sm font-medium text-[#303942]">
                Location
                <input name="location" defaultValue={selectedEvent.location ?? ""} className={`${fieldClass} mt-1.5`} />
              </label>
            </>
          )}
          <label className="block text-sm font-medium text-[#303942]">
            Notes
            <textarea
              name="notes"
              defaultValue={selectedEvent.notes ?? ""}
              rows={3}
              className="mt-1.5 block w-full min-w-0 rounded-xl border px-3 py-2 text-base"
            />
          </label>
          {message && (
            <p
              className="rounded-xl bg-[#fff4ed] px-4 py-3 text-sm text-[#a04420]"
              role="alert"
            >
              {message}
            </p>
          )}
          <div className="grid grid-cols-2 gap-3">
            <button
              type="submit"
              disabled={chargesLoading || editSaving}
              className="rounded-xl bg-[#ff6b35] py-3 text-sm font-semibold text-white disabled:opacity-50"
            >
              {editSaving ? <LoadingSpinner label="Saving..." /> : "Save"}
            </button>
            <button
              type="button"
              onClick={() => setIsEditing(false)}
              className="rounded-xl bg-[#f5f2ee] py-3 text-sm font-semibold"
            >
              Cancel
            </button>
          </div>
        </form>
      </div>
    );
  }

  async function removeEvent(all: boolean) {
    if (
      !selectedEvent ||
      !window.confirm(all ? "Delete the entire series?" : "Delete this event?")
    )
      return;
    const actionId = ++statusActionId.current;
    setDeleteAction(all ? "series" : "event");
    const data = new FormData();
    data.set("eventId", selectedEvent.id);
    if (all && selectedEvent.series_id)
      data.set("seriesId", selectedEvent.series_id);
    const result = await deleteScheduleEvent(data);
    if (result.error) {
      if (actionId === statusActionId.current) setMessage(result.error);
    } else {
      setSelectedEvent(null);
      if (actionId === statusActionId.current) setMessage(result.notificationWarning ? `Event deleted. ${result.notificationWarning}` : "Event deleted and band members reminded.");
    }
    setDeleteAction(null);
  }

  async function sendReminder() {
    if (!selectedEvent || reminderSending) return;
    setReminderSending(true);
    setMessage("");
    const result = await sendScheduleReminder(selectedEvent.id);
    if (result.error) setMessage(result.error);
    else setMessage(result.warning || `Reminder sent to ${result.sent ?? 0} device${result.sent === 1 ? "" : "s"}.`);
    setReminderSending(false);
  }

  function openAddEvent(date = "") {
    if (!isAdmin) return;
    statusActionId.current += 1;
    setMessage("");
    setSelectedDate(date);
    setEventType("practice");
    setSelectedStudioId("");
    setEventLocation("");
    setEventHasCost(false);
    setNotifyMembers(true);
    setAddCostInput("");
    setAddChargeInputs({});
    setIsOpen(true);
  }

  const selectedEventIsCompleted = selectedEvent?.status === "completed";
  const canEditSelectedEvent = Boolean(selectedEvent && !selectedEventIsCompleted);
  const canModifySelectedEvent = Boolean(isAdmin && selectedEvent && !selectedEventIsCompleted);

  return (
    <div className="min-w-0">
      <div className="mx-auto min-w-0 max-w-6xl">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <h1 className="text-3xl font-bold tracking-tight text-[#17202a]">
                Schedule
              </h1>
              <p className="mt-2 text-base leading-6 text-[#566270]">
                See your band&apos;s week at a glance.
              </p>
              <p className="mt-2 text-sm leading-6 text-[#69727d]">
                Use <span className="font-semibold text-[#566270]">Add</span> to add events, studio time, or unavailability.
              </p>
            </div>
            <div className="relative">
              <p className="mb-1 text-right text-xs font-medium text-[#69727d]">Add to schedule</p>
              <button type="button" onClick={() => setAddMenuOpen((open) => !open)} className="rounded-xl bg-[#ff6b35] px-4 py-2.5 text-sm font-semibold text-white">Add <span aria-hidden="true">+</span></button>
              {addMenuOpen && <div className="absolute right-0 z-30 mt-2 w-56 rounded-2xl border border-[#e8e1e9] bg-white p-2 shadow-xl">
                <p className="px-3 py-2 text-xs font-semibold uppercase tracking-wide text-[#69727d]">Add to schedule</p>
                {isAdmin && <button type="button" onClick={() => { setAddMenuOpen(false); openAddEvent(); }} className="block w-full rounded-xl px-3 py-2.5 text-left text-sm font-semibold text-[#303942] hover:bg-[#f8f5f1]">Event</button>}
                <button type="button" onClick={() => { setAddMenuOpen(false); setAddUnavailabilityOpen(true); }} className="block w-full rounded-xl px-3 py-2.5 text-left text-sm font-semibold text-[#303942] hover:bg-[#f8f5f1]">Unavailability</button>
                {isAdmin && <button type="button" onClick={() => { setAddMenuOpen(false); setAddStudioSlotOpen(true); }} className="block w-full rounded-xl px-3 py-2.5 text-left text-sm font-semibold text-[#303942] hover:bg-[#f8f5f1]">Studio time</button>}
                {isAdmin && <button type="button" onClick={() => { setAddMenuOpen(false); setAddStudioOpen(true); }} className="block w-full rounded-xl px-3 py-2.5 text-left text-sm font-semibold text-[#303942] hover:bg-[#f8f5f1]">Studio</button>}
              </div>}
            </div>
          </div>
          {isAdmin && waitingConfirmations.length > 0 && (
            <section className="mt-8 rounded-2xl border border-[#f0d4c5] bg-[#fff8f3] p-5">
              <h2 className="font-semibold text-[#17202a]">
                Waiting confirmations
              </h2>
              <div className="mt-3 space-y-2">
                {waitingConfirmations.map((event) => (
                  <button
                    key={event.id}
                    type="button"
                    onClick={() => setReviewEvent(event)}
                    className="flex w-full items-center justify-between rounded-xl border border-[#f0d4c5] bg-white px-4 py-3 text-left text-sm"
                  >
                    <span>
                      <b>{event.title}</b>
                      <br />
                      <span className="text-[#69727d]">
                        {formatEventDate(event.ends_at)}
                      </span>
                    </span>
                    <span className="font-semibold text-[#e95a27]">Review</span>
                  </button>
                ))}
              </div>
            </section>
          )}
          <section className="mt-8 rounded-2xl border border-[#e8e1e9] bg-white p-3 shadow-sm sm:p-5">
            <FullScheduleCalendar events={events} unavailability={unavailability} studioSlots={managedStudios.flatMap((studio) => studio.slots)} onEvent={(event) => setSelectedEvent(event)} onDate={openAddEvent} />
          </section>
          <AddUnavailability members={unavailabilityMembers} isAdmin={isAdmin} open={addUnavailabilityOpen} onClose={() => setAddUnavailabilityOpen(false)} />
          <AddStudioSlot studios={managedStudios} open={addStudioSlotOpen} onClose={() => setAddStudioSlotOpen(false)} onAdded={(slot: StudioSlot) => setManagedStudios((current) => current.map((studio) => studio.id === slot.studio_id ? { ...studio, slots: [...studio.slots, slot] } : studio))} />
          <AddStudio open={addStudioOpen} onClose={() => setAddStudioOpen(false)} />
          <ManageUnavailability entries={unavailability as Unavailability[]} membershipId={unavailabilityAccess?.membershipId ?? ""} isAdmin={isAdmin} />
          <StudioManager initialStudios={managedStudios} isAdmin={isAdmin} loadError={studioError} />
          {message && <p className="mt-4 text-sm text-[#24734b]">{message}</p>}
        </div>
      {reviewEvent && (
        <WaitingConfirmationModal
          event={reviewEvent}
          onClose={(warning) => { setReviewEvent(null); setMessage(warning ? `Event confirmed and charges applied. ${warning}` : "Event confirmed and charges applied."); }}
        />
      )}
      {selectedEvent && !isEditing && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/30 p-5">
          <div className="w-full max-w-md rounded-t-3xl bg-white p-5 shadow-2xl sm:rounded-3xl sm:p-7">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs font-semibold uppercase text-[#ff6b35]">
                  {selectedEvent.type}
                </p>
                <h2 className="mt-2 text-2xl font-semibold">
                  {selectedEvent.title}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setSelectedEvent(null)}
                className="text-2xl"
              >
                &times;
              </button>
            </div>
            <div className="mt-6 space-y-4 text-sm">
              <p>
                <b>When</b>
                <br />
                {formatEventDate(selectedEvent.starts_at)} &rarr;{" "}
                {formatEventTime(selectedEvent.ends_at)}
              </p>
              {selectedEvent.added_by_name && <p><b>Added by</b><br />{selectedEvent.added_by_name}</p>}
              {selectedEvent.location && (
                <p>
                  <b>Location</b>
                  <br />
                  {selectedEvent.location}
                  <OpenInMapsLink location={selectedEvent.location} />
                </p>
              )}
              {selectedEvent.notes && (
                <p className="whitespace-pre-wrap">
                  <b>Notes</b>
                  <br />
                  {selectedEvent.notes}
                </p>
              )}
              {selectedEvent.cost_cents != null &&
                selectedEvent.cost_cents > 0 && (
                  <p>
                    <b>Cost</b>
                    <br />
                    {currencyFormatter.format(selectedEvent.cost_cents / 100)}
                  </p>
                )}
            </div>
            {canEditSelectedEvent && <button type="button" onClick={() => void startEdit(selectedEvent)} className="mt-6 h-11 w-full rounded-xl bg-[#ff6b35] text-sm font-semibold text-white">{isAdmin ? "Edit event" : "Edit notes"}</button>}
            {isAdmin && <button type="button" onClick={() => void sendReminder()} disabled={reminderSending} className="mt-3 flex h-11 w-full items-center justify-center rounded-xl border border-[#f0d4c5] bg-[#fff8f3] px-3 text-sm font-semibold text-[#a04420] disabled:cursor-not-allowed disabled:opacity-50">{reminderSending ? <LoadingSpinner label="Sending reminder..." /> : "Send reminder"}</button>}
            <div className="mt-4 grid gap-2 sm:grid-cols-2">
              {canModifySelectedEvent && (
                <>
                  <button
                    type="button"
                    onClick={() => void removeEvent(false)}
                    disabled={deleteAction !== null}
                    className="flex items-center justify-center rounded-xl border border-[#e7b4a7] bg-[#fff4ed] px-3 py-2.5 text-sm font-semibold text-[#a04420] hover:bg-[#ffe5dc] disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    {deleteAction === "event" ? <LoadingSpinner label="Deleting..." /> : "Delete event"}
                  </button>
                  {selectedEvent.series_id && (
                    <button
                      type="button"
                      onClick={() => void removeEvent(true)}
                      disabled={deleteAction !== null}
                      className="flex items-center justify-center rounded-xl border border-[#d99b8d] bg-[#fce9e4] px-3 py-2.5 text-sm font-semibold text-[#8e2f1e] hover:bg-[#f8d9d1] disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      {deleteAction === "series" ? <LoadingSpinner label="Deleting..." /> : "Delete series"}
                    </button>
                  )}
                </>
              )}
            </div>
          </div>
        </div>
      )}

      {isEditing && editEventForm()}
      {isOpen && !selectedEvent && !isEditing && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/30 p-0 sm:items-center sm:p-5">
          <form
            onSubmit={(event) => {
              event.preventDefault();
              void submit(new FormData(event.currentTarget));
            }}
            className="max-h-[92vh] w-full max-w-lg space-y-4 overflow-y-auto overflow-x-hidden rounded-t-3xl bg-white p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] sm:rounded-3xl sm:p-7"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-2xl font-semibold">Add event</h2>
              <button
                type="button"
                onClick={() => setIsOpen(false)}
                className="px-2 text-2xl"
                aria-label="Close"
              >
                &times;
              </button>
            </div>
            <label className="block text-sm font-medium text-[#303942]">
              Type
              <select name="type" value={eventType} onChange={(event) => setEventType(event.target.value as "practice" | "gig")} className={`${fieldClass} mt-1.5`}>
                <option value="practice">Practice</option>
                <option value="gig">Gig</option>
              </select>
            </label>
            <label className="block text-sm font-medium text-[#303942]">
              Title
              <input
                name="title"
                placeholder="Title"
                className={`${fieldClass} mt-1.5`}
              />
            </label>
            {isAdmin && <label className="flex items-center gap-3 rounded-xl border border-[#e8e1e9] bg-white px-4 py-3 text-sm font-medium text-[#303942]"><input name="notifyMembers" type="checkbox" value="true" checked={notifyMembers} onChange={(event) => setNotifyMembers(event.target.checked)} className="h-5 w-5 accent-[#ff6b35]" />Send notification to band members</label>}
            {isAdmin && (
              <>
                <label className="flex items-center gap-3 rounded-xl border border-[#e8e1e9] bg-white px-4 py-3 text-sm font-medium text-[#303942]">
                  <input name="hasCost" type="checkbox" value="true" checked={eventHasCost} onChange={(event) => setEventHasCost(event.target.checked)} className="h-5 w-5 accent-[#ff6b35]" />
                  This event has a cost
                </label>
                {eventHasCost && <div className="space-y-4">
                <label className="block text-sm font-medium text-[#303942]">
                  Total cost ($)
                  <input
                    name="costCents"
                    type="number"
                    inputMode="decimal"
                    min="0"
                    step="0.01"
                    value={addCostInput}
                    onChange={(event) => setAddCostInput(event.target.value)}
                    className={`${fieldClass} mt-1.5`}
                  />
                </label>
                <details className="rounded-xl border border-[#e8e1e9] p-4">
                  <summary className="cursor-pointer text-sm font-semibold text-[#303942]">
                    Member charges
                  </summary>
                  <div className="mt-4 space-y-3">
                    {members.map((member) => (
                      <label
                        key={member.id}
                        className="grid grid-cols-[minmax(0,1fr)_7rem] items-center gap-3 text-sm"
                      >
                        <span className="truncate">{member.name} ($)</span>
                        <input
                          name={`charge_${member.id}`}
                          type="number"
                          inputMode="decimal"
                          min="0"
                          step="0.01"
                          value={addChargeInputs[member.id] ?? "0"}
                          onChange={(event) => setAddChargeInputs((current) => ({ ...current, [member.id]: event.target.value }))}
                          placeholder="$0.00"
                          className="h-10 w-full min-w-0 rounded-lg border px-3 text-base"
                        />
                      </label>
                    ))}
                  </div>
                  <p className={`mt-4 text-sm font-semibold ${addChargeTotalCents === addExpectedCostCents ? "text-[#24734b]" : "text-[#a04420]"}`}>Current total: ${(addChargeTotalCents / 100).toFixed(2)} / ${(addExpectedCostCents / 100).toFixed(2)}</p>
                </details>
                </div>}
              </>
            )}
            <PickerInput
              label="Date"
              icon="calendar"
              name="date"
              type="date"
              value={selectedDate}
              onChange={(event) => setSelectedDate(event.target.value)}
              required
            />
            <div className="grid grid-cols-2 gap-3">
              <PickerInput
                label="Starts"
                icon="clock"
                name="startsAt"
                type="time"
                required
              />
              <PickerInput
                label="Ends"
                icon="clock"
                name="endsAt"
                type="time"
                required
              />
            </div>
            <label className="block text-sm font-medium text-[#303942]">
              Repeat
              <select
                name="repeatWeeks"
                value={repeatWeeks}
                onChange={(event) => {
                  setRepeatWeeks(event.target.value);
                  setRepeatIndefinitely(true);
                }}
                className={`${fieldClass} mt-1.5`}
              >
                <option value="0">Does not repeat</option>
                <option value="1">Every week</option>
                <option value="2">Every 2 weeks</option>
                <option value="3">Every 3 weeks</option>
              </select>
            </label>
            {repeatWeeks !== "0" && (
              <>
                <label className="flex items-center gap-2 text-sm">
                  <input
                    name="repeatIndefinitely"
                    type="checkbox"
                    checked={repeatIndefinitely}
                    onChange={(event) =>
                      setRepeatIndefinitely(event.target.checked)
                    }
                  />
                  Repeat indefinitely
                </label>
                {!repeatIndefinitely && (
                  <PickerInput
                    label="Repeat until"
                    icon="calendar"
                    name="repeatUntil"
                    type="date"
                    required
                  />
                )}
              </>
            )}
            {eventType === "practice" && studios.length > 0 && (
              <label className="block text-sm font-medium text-[#303942]">
                Use a studio <span className="font-normal text-[#69727d]">(optional)</span>
                <select
                  value={selectedStudioId}
                  onChange={(event) => {
                    const studioId = event.target.value;
                    const studio = studios.find((entry) => entry.id === studioId);
                    setSelectedStudioId(studioId);
                    setEventLocation(studio ? [studio.name, studio.location].filter(Boolean).join(" — ") : "");
                  }}
                  className={`${fieldClass} mt-1.5`}
                >
                  <option value="">Choose a studio</option>
                  {studios.map((studio) => (
                    <option key={studio.id} value={studio.id}>
                      {studio.name}{studio.location ? ` — ${studio.location}` : ""}
                    </option>
                  ))}
                </select>
                <span className="mt-1 block text-xs font-normal text-[#69727d]">Selecting a studio fills in its location. You can edit the location below.</span>
              </label>
            )}
            <label className="block text-sm font-medium text-[#303942]">
              Location
              <input
                name="location"
                placeholder="Location"
                value={eventLocation}
                onChange={(event) => setEventLocation(event.target.value)}
                className={`${fieldClass} mt-1.5`}
              />
            </label>
            <label className="block text-sm font-medium text-[#303942]">
              Notes
              <textarea
                name="notes"
                placeholder="Notes"
                rows={3}
                className="mt-1.5 block w-full min-w-0 rounded-xl border px-3 py-2 text-base"
              />
            </label>
            {message && (
              <p
                className="rounded-xl bg-[#fff4ed] px-4 py-3 text-sm text-[#a04420]"
                role="alert"
              >
                {message}
              </p>
            )}
            <button
              type="submit"
              disabled={eventSaving}
              className="flex h-11 w-full items-center justify-center rounded-xl bg-[#ff6b35] font-semibold text-white disabled:cursor-not-allowed disabled:opacity-50"
            >
              {eventSaving ? <LoadingSpinner label="Saving event..." /> : "Save event"}
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
