import ScheduleCalendar from "./schedule-calendar";
import DashboardShell from "../dashboard-shell";
import { connection } from "next/server";
import { getScheduleEvents, getScheduleMembers, getScheduleAccess, getWaitingConfirmations, getScheduleUnavailability } from "@/lib/backend/schedule";
import { getStudios } from "@/lib/backend/studios";

export const instant = false;

export default async function SchedulePage() {
  await connection();
  const [events, members, isAdmin, waitingConfirmations, unavailability, studioData] = await Promise.all([getScheduleEvents(), getScheduleMembers(), getScheduleAccess(), getWaitingConfirmations(), getScheduleUnavailability(), getStudios()]);
  return (
    <DashboardShell active="Schedule" wide>
      <ScheduleCalendar events={events} members={members} isAdmin={isAdmin} waitingConfirmations={waitingConfirmations} unavailability={unavailability} studios={studioData.studios} studioError={studioData.error} />
    </DashboardShell>
  );
}