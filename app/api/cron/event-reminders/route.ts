import { sendCronNotification } from "@/lib/notifications/send-notification";
import { formatEventDateTime, getSydneyDateTimeParts } from "@/lib/date-format";

// Days before an event that get a reminder, and how to word each one
const REMINDERS: Record<number, string> = { 3: "in 3 days", 1: "tomorrow" };
const MAX_DAYS = Math.max(...Object.keys(REMINDERS).map(Number));

type EventRow = { id: string; band_id: string; title: string; starts_at: string; location: string | null };
type MemberRow = { id: string; band_id: string };
type UnavailableRow = { membership_id: string; start_date: string; end_date: string };

const localDate = (iso: string) => getSydneyDateTimeParts(iso).date; // "YYYY-MM-DD"
const dayNumber = (date: string) => Date.parse(`${date}T00:00:00Z`) / 86_400_000;

export async function POST(request: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || request.headers.get("authorization") !== `Bearer ${secret}`) {
    return Response.json({ error: "Unauthorized." }, { status: 401 });
  }

  const url = process.env.SUPABASE_URL!;
  const key = process.env.SUPABASE_SECRET_KEY!;
  const headers = { apikey: key, Authorization: `Bearer ${key}` };
  const get = async <T,>(path: string): Promise<T | null> => {
    const res = await fetch(`${url}/rest/v1/${path}`, { headers, cache: "no-store" });
    return res.ok ? ((await res.json().catch(() => null)) as T | null) : null;
  };
  const fail = (what: string) => Response.json({ error: `Unable to load ${what}.` }, { status: 502 });

  const now = new Date();
  const today = localDate(now.toISOString());
  const horizon = new Date(now.getTime() + (MAX_DAYS + 2) * 86_400_000).toISOString();

  // 1. Scheduled events in the coming days
  const events = await get<EventRow[]>(
    `events?select=id,band_id,title,starts_at,location&status=eq.scheduled` +
    `&starts_at=gte.${encodeURIComponent(now.toISOString())}&starts_at=lte.${encodeURIComponent(horizon)}` +
    `&order=starts_at.asc`
  );
  if (!events) return fail("events");

  // 2. Keep the ones exactly 3 or 1 days away
  const due = events
    .map((e) => {
      const date = localDate(e.starts_at);
      return { ...e, date, daysUntil: Math.round(dayNumber(date) - dayNumber(today)) };
    })
    .filter((e) => e.daysUntil in REMINDERS);
  if (!due.length) return Response.json({ events: 0, sent: 0, failed: 0 });

  // 3. Confirmed members of those bands
  const bandIds = [...new Set(due.map((e) => e.band_id))];
  const members = await get<MemberRow[]>(
    `memberships?select=id,band_id&confirmed=eq.true&band_id=in.(${bandIds.map(encodeURIComponent).join(",")})`
  );
  if (!members) return fail("members");

  // 4. Their unavailability (still relevant from today onwards)
  const unavailable = members.length
    ? await get<UnavailableRow[]>(
        `unavailability?select=membership_id,start_date,end_date` +
        `&membership_id=in.(${members.map((m) => encodeURIComponent(m.id)).join(",")})&end_date=gte.${today}`
      )
    : [];
  if (!unavailable) return fail("unavailability");

  // 5. Send one notification per event
  let sent = 0, failed = 0;
  for (const e of due) {
    const recipients = members
      .filter((m) => m.band_id === e.band_id)
      .filter((m) => !unavailable.some((u) => u.membership_id === m.id && u.start_date <= e.date && e.date <= u.end_date))
      .map((m) => m.id);
    if (!recipients.length) continue;

    try {
      const out = await sendCronNotification({
        bandId: e.band_id,
        recipientMembershipIds: recipients,
        notification: {
          title: `${e.title} ${REMINDERS[e.daysUntil]}`,
          body: `${formatEventDateTime(e.starts_at)}${e.location ? ` @ ${e.location}` : ""}`,
          url: "/dashboard/schedule",
        },
      });
      sent += out.sent; failed += out.failed;
    } catch (err) {
      console.error("event reminder failed", e.id, err);
      failed += 1;
    }
  }

  return Response.json({ events: due.length, sent, failed });
}