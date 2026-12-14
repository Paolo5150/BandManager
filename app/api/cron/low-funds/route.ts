import { sendCronNotification } from "@/lib/notifications/send-notification";
import { formatEventDateTime, getSydneyDateTimeParts } from "@/lib/date-format";

const REMINDERS: Record<number, string> = { 3: "in 3 days", 1: "tomorrow" };
const MAX_DAYS = Math.max(...Object.keys(REMINDERS).map(Number));

const fmt = (cents: number) =>
  (cents / 100).toLocaleString("en-AU", { style: "currency", currency: "AUD" });
const localDate = (iso: string) => getSydneyDateTimeParts(iso).date;
const dayNumber = (date: string) => Date.parse(`${date}T00:00:00Z`) / 86_400_000;

type LowBalanceRow = { band_id: string; membership_id: string; balance_cents: number };
type EventRow = { band_id: string; title: string; starts_at: string; location: string | null };

export async function POST(request: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || request.headers.get("authorization") !== `Bearer ${secret}`) {
    return Response.json({ error: "Unauthorized." }, { status: 401 });
  }

  const url = process.env.SUPABASE_URL!;
  const key = process.env.SUPABASE_SECRET_KEY!;

  const res = await fetch(`${url}/rest/v1/rpc/low_balance_members`, {
    method: "POST",
    headers: { apikey: key, Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
    body: JSON.stringify({ threshold_cents: 1000 }),
    cache: "no-store",
  });
  if (!res.ok) return Response.json({ error: "Query failed." }, { status: 502 });

  const rows = (await res.json()) as LowBalanceRow[];

  const bandIds = [...new Set(rows.map((row) => row.band_id))];
  if (!bandIds.length) return Response.json({ checked: 0, sent: 0, failed: 0, expired: 0 });

  const now = new Date();
  const today = localDate(now.toISOString());
  const horizon = new Date(now.getTime() + (MAX_DAYS + 2) * 86_400_000).toISOString();
  const eventsResponse = await fetch(
    `${url}/rest/v1/events?select=band_id,title,starts_at,location&status=eq.scheduled` +
      `&band_id=in.(${bandIds.map(encodeURIComponent).join(",")})` +
      `&starts_at=gte.${encodeURIComponent(now.toISOString())}&starts_at=lte.${encodeURIComponent(horizon)}` +
      `&order=starts_at.asc`,
    { headers: { apikey: key, Authorization: `Bearer ${key}` }, cache: "no-store" }
  );
  if (!eventsResponse.ok) return Response.json({ error: "Event query failed." }, { status: 502 });

  const nextEventByBand = new Map<string, EventRow>();
  for (const event of (await eventsResponse.json()) as EventRow[]) {
    if (!nextEventByBand.has(event.band_id)) nextEventByBand.set(event.band_id, event);
  }
  const dueRows = rows.filter((row) => {
    const event = nextEventByBand.get(row.band_id);
    if (!event) return false;
    const daysUntil = Math.round(dayNumber(localDate(event.starts_at)) - dayNumber(today));
    return daysUntil in REMINDERS;
  });

  let sent = 0, failed = 0, expired = 0;
  for (const r of dueRows) {
    const event = nextEventByBand.get(r.band_id)!;
    const daysUntil = Math.round(dayNumber(localDate(event.starts_at)) - dayNumber(today));
    try {
      const out = await sendCronNotification({
        bandId: r.band_id,
        recipientMembershipIds: [r.membership_id],
        notification: {
          title: `Low band balance — event ${REMINDERS[daysUntil]}`,
          body: `Your balance is ${fmt(r.balance_cents)}. ${event.title} is ${formatEventDateTime(event.starts_at)}${event.location ? ` @ ${event.location}` : ""}. Please top up when you can.`,
          url: "/dashboard/finance",
        },
      });
      sent += out.sent; failed += out.failed; expired += out.expired;
    } catch (e) {
      console.error("low-funds notify failed", r.membership_id, e);
      failed += 1;
    }
  }
  return Response.json({ checked: rows.length, due: dueRows.length, sent, failed, expired });
}