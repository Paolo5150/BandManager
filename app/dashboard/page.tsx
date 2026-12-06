import { connection } from "next/server";
import { getDashboardData } from "@/lib/backend/dashboard-data";
import { getScheduleAccess, getUpcomingOverviewEvents, type ScheduleEvent } from "@/lib/backend/schedule";
import DashboardShell from "./dashboard-shell";
import PageHeader from "./page-header";
import NotificationControls from "./notification-controls";
import SendUpcomingReminderButton from "./send-upcoming-reminder-button";
import OpenInMapsLink from "./open-in-maps-link";
import { formatDate, formatEventTime, formatWeekday } from "@/lib/date-format";
import BandNameEditor from "./band-name-editor";

export const instant = false;

function EventCard({ event, label, canSendReminder = false }: { event: ScheduleEvent | null; label: string; canSendReminder?: boolean }) {
  return (
    <section className="min-w-0 rounded-2xl border border-[#e8e1e9] bg-white p-4 shadow-sm sm:p-5">
      <p className="inline-flex rounded-full bg-[#fff1e9] px-2.5 py-1 text-[11px] font-bold uppercase tracking-[0.14em] text-[#a04420]">{label}</p>
      {event ? (
        <>
          <h2 className="mt-2 break-words text-xl font-bold tracking-tight text-[#17202a] sm:text-2xl">{event.title}</h2>
          <dl className="mt-4 divide-y divide-[#e8e1d9] rounded-xl border border-[#e8e1d9] bg-[#fcfbf9] px-4 text-sm">
            <div className="py-3">
              <dt className="text-[11px] font-bold uppercase tracking-wider text-[#69727d]">When</dt>
              <dd className="mt-2 grid gap-2 sm:grid-cols-2">
                <div className="rounded-lg border border-[#e8e1d9] bg-white p-3">
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-[#69727d]">Date</p>
                  <p className="mt-1 font-semibold text-[#17202a]">{formatWeekday(event.starts_at)}</p>
                  <p className="text-sm text-[#566270]">{formatDate(event.starts_at)}</p>
                </div>
                <div className="rounded-lg border border-[#f0d4c5] bg-[#fff8f3] p-3">
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-[#a04420]">Time</p>
                  <p className="mt-1 text-lg font-bold text-[#17202a]">{formatEventTime(event.starts_at)}</p>
                  <p className="text-xs text-[#566270]">Until {formatEventTime(event.ends_at)}</p>
                </div>
              </dd>
            </div>
            {event.location && (
              <div className="py-3">
                <dt className="text-[11px] font-bold uppercase tracking-wider text-[#69727d]">Location</dt>
                <dd className="mt-1 flex items-start justify-between gap-2 font-medium leading-6 text-[#303942]">
                  <span className="break-words">{event.location}</span>
                  <OpenInMapsLink location={event.location} />
                </dd>
              </div>
            )}
            {event.notes && (
              <div className="py-3">
                <dt className="text-[11px] font-bold uppercase tracking-wider text-[#69727d]">Notes</dt>
                <dd className="mt-1 whitespace-pre-wrap break-words leading-6 text-[#303942]">{event.notes}</dd>
              </div>
            )}
          </dl>
          {canSendReminder && <SendUpcomingReminderButton eventId={event.id} />}
        </>
      ) : <p className="mt-3 text-sm text-[#69727d]">No upcoming event.</p>}
    </section>
  );
}

export default async function DashboardPage() {
  await connection();
  const [{ userName, bandName, bandId, isAdmin }, { next, nextGig }, scheduleAccess] = await Promise.all([getDashboardData(), getUpcomingOverviewEvents(), getScheduleAccess()]);
  return (
    <DashboardShell active="Overview" bandName={bandName}>
      <PageHeader title={`Good to see you, ${userName}`} description="Here's what's coming up for your band." action={isAdmin ? <BandNameEditor key={bandId} initialName={bandName} /> : undefined} />
      <NotificationControls vapidPublicKey={process.env.VAPID_PUBLIC_KEY ?? ""} />
      <div className="mt-6 grid gap-4 sm:mt-8 md:grid-cols-2">
        <EventCard event={next} label="Next event" canSendReminder={scheduleAccess} />
        <EventCard event={nextGig} label="Next gig" />
      </div>
    </DashboardShell>
  );
}