import ScheduleCalendar from "./schedule-calendar";
import DashboardShell from "../dashboard-shell";
import { connection } from "next/server";
import { getScheduleEvents, getScheduleMembers, getScheduleAccess, getWaitingConfirmations, getScheduleUnavailability } from "@/lib/backend/schedule";
import { getStudios } from "@/lib/backend/studios";
import { getUnavailabilityMembers, getUnavailabilityAccess } from "@/lib/backend/unavailability";

export const instant = false;

export default async function SchedulePage() {
  await connection();
  const [events, members, isAdmin, waitingConfirmations, unavailability, studioData, unavailabilityMembers, unavailabilityAccess] = await Promise.all([getScheduleEvents(), getScheduleMembers(), getScheduleAccess(), getWaitingConfirmations(), getScheduleUnavailability(), getStudios(), getUnavailabilityMembers(), getUnavailabilityAccess()]);
  return (
    <DashboardShell active="Schedule" wide>
      <ScheduleCalendar events={events} members={members} isAdmin={isAdmin} waitingConfirmations={waitingConfirmations} unavailability={unavailability} studios={studioData.studios} studioError={studioData.error} unavailabilityMembers={unavailabilityMembers} unavailabilityAccess={unavailabilityAccess} />
    </DashboardShell>
  );
}