"use client";

import { useEffect, useState } from "react";
import FullCalendar from "@fullcalendar/react";
import type { EventInput } from "@fullcalendar/core";
import dayGridPlugin from "@fullcalendar/daygrid";
import timeGridPlugin from "@fullcalendar/timegrid";
import interactionPlugin from "@fullcalendar/interaction";
import type { ScheduleEvent, ScheduleUnavailability } from "@/lib/backend/schedule";
import type { Unavailability } from "@/lib/backend/unavailability";
import type { StudioSlot } from "@/lib/backend/studios";
import { unavailableColor } from "../unavailability-colors";
import { formatEventDateTime, getSydneyDateTimeParts } from "@/lib/date-format";

function calendarValue(value: string) {
  const parts = getSydneyDateTimeParts(value);
  return `${parts.date}T${parts.time}:00`;
}

type FullScheduleCalendarProps = {
  events?: ScheduleEvent[];
  unavailability?: ScheduleUnavailability[];
  personalEntries?: Unavailability[];
  studioSlots?: StudioSlot[];
  onEvent?: (event: ScheduleEvent) => void;
  onDate: (date: string) => void;
};

export default function FullScheduleCalendar({
  events = [],
  unavailability = [],
  personalEntries = [],
  studioSlots = [],
  onEvent,
  onDate,
}: FullScheduleCalendarProps) {
  const [visibleCategories, setVisibleCategories] = useState({
    bookedEvents: true,
    studioSlots: false,
    unavailabilities: true,
  });
  const [unavailabilityNotice, setUnavailabilityNotice] = useState<{
    memberName: string;
    dateRange: string;
  } | null>(null);
  useEffect(() => {
    if (!unavailabilityNotice) return;
    const timeoutId = window.setTimeout(() => setUnavailabilityNotice(null), 5000);
    return () => window.clearTimeout(timeoutId);
  }, [unavailabilityNotice]);

  const visibleEvents = visibleCategories.bookedEvents ? events : [];
  const visibleUnavailability = visibleCategories.unavailabilities ? unavailability : [];
  const visiblePersonalEntries = visibleCategories.unavailabilities ? personalEntries : [];
  const visibleStudioSlots = visibleCategories.studioSlots ? studioSlots : [];
  const calendarEvents: EventInput[] = [
    ...visibleEvents.map((event) => ({
      id: event.id,
      title: event.title,
      start: calendarValue(event.starts_at),
      end: calendarValue(event.ends_at),
      backgroundColor: event.status === "completed" ? "#dff5e9" : "#c2410c",
      borderColor: event.status === "completed" ? "#78c99a" : "#9a3412",
      textColor: event.status === "completed" ? "#24734b" : "#ffffff",
      classNames: ["schedule-calendar-event"],
      extendedProps: { scheduleEvent: event },
    })),
    ...visibleUnavailability.map((entry) => ({ id: `unavailable-${entry.id}`, title: `Unavailable · ${entry.member_name}`, start: calendarValue(entry.start_date), end: calendarValue(entry.end_date), ...unavailableColor(entry.membership_id, entry.member_name), classNames: ["unavailability-calendar-event"], extendedProps: { unavailable: true, memberName: entry.member_name, startDate: entry.start_date, endDate: entry.end_date } })),
    ...visiblePersonalEntries.map((entry) => ({ id: entry.id, title: `Unavailable · ${entry.member_name}`, start: calendarValue(entry.start_date), end: calendarValue(entry.end_date), ...unavailableColor(entry.membership_id, entry.member_name), classNames: ["unavailability-calendar-event"], extendedProps: { personalEntry: entry, memberName: entry.member_name, startDate: entry.start_date, endDate: entry.end_date } })),
    ...visibleStudioSlots.flatMap((slot): EventInput[] => {
      const timeLabel = `${slot.start_time.slice(0, 5)}–${slot.end_time.slice(0, 5)}`;
      const title = ["Studio", timeLabel, slot.studio_name, slot.room_name].filter(Boolean).join(" · ");
      const common: EventInput = {
        id: `studio-slot-${slot.id}`,
        title,
        textColor: "#155e75",
        classNames: ["studio-availability-calendar-event"],
        extendedProps: { studioSlot: slot },
      };
      if (slot.weekday !== null) {
        return [{ ...common, daysOfWeek: [slot.weekday], startTime: slot.start_time, endTime: slot.end_time }];
      }
      if (slot.slot_date) {
        return [{ ...common, start: `${slot.slot_date}T${slot.start_time}`, end: `${slot.slot_date}T${slot.end_time}` }];
      }
      return [];
    }),
  ];
  const eventDayStyles = new Map<string, "scheduled" | "confirmed">();
  const studioWeekdays = new Set(visibleStudioSlots.flatMap((slot) => slot.weekday === null ? [] : [slot.weekday]));
  const studioDates = new Set(visibleStudioSlots.flatMap((slot) => slot.slot_date === null ? [] : [slot.slot_date]));
  for (const event of visibleEvents) {
    const day = calendarValue(event.starts_at).slice(0, 10);
    const style = event.status === "completed" ? "confirmed" : "scheduled";
    if (style === "confirmed" || !eventDayStyles.has(day)) eventDayStyles.set(day, style);
  }
  return (
    <div className="full-calendar-wrapper">
      <p className="calendar-scroll-hint">Swipe sideways to see the rest of the week.</p>
      {(events.length > 0 || studioSlots.length > 0 || unavailability.length > 0 || personalEntries.length > 0) && (
        <div className="calendar-availability-legend" role="group" aria-label="Calendar visibility filters">
          {events.length > 0 && (
            <label className="calendar-legend-item">
              <input
                type="checkbox"
                className="calendar-legend-toggle"
                aria-label="Show booked events"
                checked={visibleCategories.bookedEvents}
                onChange={(event) => setVisibleCategories((current) => ({ ...current, bookedEvents: event.target.checked }))}
              />
              <span className="calendar-legend-swatch calendar-legend-event" aria-hidden="true" />
              <span>Booked events</span>
            </label>
          )}
          {studioSlots.length > 0 && (
            <label className="calendar-legend-item">
              <input
                type="checkbox"
                className="calendar-legend-toggle"
                aria-label="Show studio slots"
                checked={visibleCategories.studioSlots}
                onChange={(event) => setVisibleCategories((current) => ({ ...current, studioSlots: event.target.checked }))}
              />
              <span className="calendar-legend-swatch calendar-legend-studio" aria-hidden="true" />
              <span>Studio slots</span>
            </label>
          )}
          {(unavailability.length > 0 || personalEntries.length > 0) && (
            <label className="calendar-legend-item">
              <input
                type="checkbox"
                className="calendar-legend-toggle"
                aria-label="Show unavailabilities"
                checked={visibleCategories.unavailabilities}
                onChange={(event) => setVisibleCategories((current) => ({ ...current, unavailabilities: event.target.checked }))}
              />
              <span className="calendar-legend-swatch calendar-legend-unavailable" aria-hidden="true" />
              <span>Unavailabilities</span>
            </label>
          )}
        </div>
      )}
      {unavailabilityNotice && (
        <div
          className="calendar-unavailability-toast fixed z-50 flex items-start justify-between gap-4 rounded-2xl border border-[#e8e1e9] bg-white p-4 text-[#17202a] shadow-lg"
          style={{ position: "fixed", right: "1rem", bottom: "1rem", zIndex: 60, width: "min(22rem, calc(100vw - 2rem))" }}
          role="status"
          aria-live="polite"
        >
          <div className="min-w-0">
            <strong className="block text-sm font-semibold">{unavailabilityNotice.memberName} is unavailable</strong>
            <p className="mt-1 text-sm text-[#566270]">{unavailabilityNotice.dateRange}</p>
          </div>
          <button type="button" className="shrink-0 text-xs font-semibold text-[#285f9e]" aria-label="Dismiss unavailability details" onClick={() => setUnavailabilityNotice(null)}>
            Close
          </button>
        </div>
      )}
      <FullCalendar
        plugins={[dayGridPlugin, timeGridPlugin, interactionPlugin]}
        initialView="dayGridMonth"
        headerToolbar={{ left: "prev,next today", center: "title", right: "dayGridMonth,timeGridWeek" }}
        height="auto"
        expandRows
        dayMaxEvents={2}
        dayCellClassNames={(arg) => {
          const day = `${arg.date.getFullYear()}-${String(arg.date.getMonth() + 1).padStart(2, "0")}-${String(arg.date.getDate()).padStart(2, "0")}`;
          const style = eventDayStyles.get(day);
          const classes = style ? [`schedule-day-${style}`] : [];
          if (studioDates.has(day) || studioWeekdays.has(arg.date.getDay())) classes.push("studio-day-available");
          return classes;
        }}
        displayEventTime={false}
        eventContent={(info) => {
          const isUnavailable = Boolean(info.event.extendedProps.unavailable || info.event.extendedProps.personalEntry);
          const isStudio = Boolean(info.event.extendedProps.studioSlot);
          const label = isUnavailable
            ? String(info.event.extendedProps.memberName ?? "Unavailable")
            : info.event.title;
          return (
            <span className="calendar-event-content" title={info.event.title}>
              <span className={`calendar-event-marker ${isUnavailable ? "calendar-event-marker-unavailable" : isStudio ? "calendar-event-marker-studio" : "calendar-event-marker-booked"}`} aria-hidden="true" />
              <span className="calendar-event-label">{label}</span>
            </span>
          );
        }}
        slotDuration="01:00:00"
        events={calendarEvents}
        viewDidMount={(info) => {
          const container = info.el.parentElement;
          if (!container) return;
          if (info.view.type === "timeGridWeek") {
            container.tabIndex = 0;
            container.setAttribute("role", "region");
            container.setAttribute("aria-label", "Weekly calendar, scroll horizontally to see all days");
          } else {
            container.removeAttribute("tabindex");
            container.removeAttribute("role");
            container.removeAttribute("aria-label");
          }
        }}
        eventClick={(info) => {
          const event = info.event.extendedProps.scheduleEvent as ScheduleEvent | undefined;
          if (event) onEvent?.(event);
          else if (info.event.extendedProps.unavailable || info.event.extendedProps.personalEntry) {
            setUnavailabilityNotice({
              memberName: String(info.event.extendedProps.memberName),
              dateRange: `${formatEventDateTime(String(info.event.extendedProps.startDate))} – ${formatEventDateTime(String(info.event.extendedProps.endDate))}`,
            });
          }
        }}
        dateClick={(info) => onDate(info.dateStr.slice(0, 10))}
      />
    </div>
  );
}