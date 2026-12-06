"use server";

import { revalidatePath } from "next/cache";
import { getBandContext } from "@/lib/backend/band-context";

export type StudioSlot = {
  id: string;
  studio_id: string;
  studio_name?: string;
  room_name: string | null;
  weekday: number | null;
  start_time: string;
  end_time: string;
  slot_date: string | null;
};

export type Studio = {
  id: string;
  name: string;
  location: string | null;
  notes: string | null;
  slots: StudioSlot[];
};

type StudioRow = Omit<Studio, "slots">;

async function responseError(response: Response, message: string) {
  const body = (await response.json().catch(() => null)) as {
    message?: string;
    details?: string;
  } | null;
  const detail = [body?.message, body?.details].filter(Boolean).join(" — ");
  return `${message}${detail ? `: ${detail}` : ` (HTTP ${response.status})`}`;
}

export async function getStudios(): Promise<{ studios: Studio[]; error?: string }> {
  const context = await getBandContext();
  if (!context) return { studios: [], error: "Unable to load studios. Sign in as a confirmed band member and try again." };

  let studiosResponse: Response;
  try {
    studiosResponse = await fetch(`${context.url}/rest/v1/studios?select=id,name,location,notes&band_id=eq.${encodeURIComponent(context.bandId)}&order=name.asc`, { headers: context.headers, cache: "no-store" });
  } catch {
    return { studios: [], error: "Unable to connect while loading studios. Please try again." };
  }
  if (!studiosResponse.ok) return { studios: [], error: await responseError(studiosResponse, "Unable to load studios") };

  const studioRows = (await studiosResponse.json().catch(() => null)) as StudioRow[] | null;
  if (!studioRows) return { studios: [], error: "Unable to read studio data from the database." };
  if (!studioRows.length) return { studios: [] };

  const studioIds = studioRows.map((studio) => encodeURIComponent(studio.id)).join(",");
  let slotsResponse: Response;
  try {
    slotsResponse = await fetch(`${context.url}/rest/v1/studio_slots?select=id,studio_id,room_name,weekday,start_time,end_time,slot_date&band_id=eq.${encodeURIComponent(context.bandId)}&studio_id=in.(${studioIds})&order=start_time.asc`, { headers: context.headers, cache: "no-store" });
  } catch {
    return { studios: [], error: "Unable to connect while loading studio availability. Please try again." };
  }
  if (!slotsResponse.ok) return { studios: [], error: await responseError(slotsResponse, "Unable to load studio availability") };

  const slots = (await slotsResponse.json().catch(() => null)) as StudioSlot[] | null;
  if (!slots) return { studios: [], error: "Unable to read studio availability from the database." };
  const slotsByStudio = new Map<string, StudioSlot[]>();
  for (const slot of slots) {
    const studioSlots = slotsByStudio.get(slot.studio_id) ?? [];
    studioSlots.push(slot);
    slotsByStudio.set(slot.studio_id, studioSlots);
  }
  return {
    studios: studioRows.map((studio) => ({
      ...studio,
      slots: (slotsByStudio.get(studio.id) ?? []).map((slot) => ({ ...slot, studio_name: studio.name })),
    })),
  };
}

export async function createStudio(formData: FormData): Promise<{ studio?: Studio; error?: string }> {
  const context = await getBandContext();
  if (!context) return { error: "You must be a confirmed band member to add a studio." };
  if (!context.isAdmin) return { error: "Only admins can manage studios." };

  const name = String(formData.get("name") ?? "").trim();
  if (!name) return { error: "Enter a studio name." };
  const location = String(formData.get("location") ?? "").trim() || null;
  const notes = String(formData.get("notes") ?? "").trim() || null;

  let response: Response;
  try {
    response = await fetch(`${context.url}/rest/v1/studios`, {
      method: "POST",
      headers: { ...context.headers, "Content-Type": "application/json", Prefer: "return=representation" },
      body: JSON.stringify({ band_id: context.bandId, name, location, notes }),
      cache: "no-store",
    });
  } catch {
    return { error: "Unable to connect while saving the studio. Please try again." };
  }
  if (!response.ok) return { error: await responseError(response, "Unable to save the studio") };
  const rows = (await response.json().catch(() => null)) as StudioRow[] | null;
  if (!rows?.[0]) return { error: "The studio was saved, but its details could not be loaded." };
  revalidatePath("/dashboard/schedule");
  return { studio: { ...rows[0], slots: [] } };
}

export async function updateStudio(studioId: string, formData: FormData): Promise<{ studio?: StudioRow; error?: string }> {
  const context = await getBandContext();
  if (!context) return { error: "You must be a confirmed band member to update a studio." };
  if (!context.isAdmin) return { error: "Only admins can manage studios." };
  if (!studioId) return { error: "Choose a studio to update." };

  const name = String(formData.get("name") ?? "").trim();
  if (!name) return { error: "Enter a studio name." };
  if (name.length > 100) return { error: "Studio names must be 100 characters or fewer." };
  const location = String(formData.get("location") ?? "").trim() || null;
  const notes = String(formData.get("notes") ?? "").trim() || null;

  let response: Response;
  try {
    response = await fetch(`${context.url}/rest/v1/studios?id=eq.${encodeURIComponent(studioId)}&band_id=eq.${encodeURIComponent(context.bandId)}`, {
      method: "PATCH",
      headers: { ...context.headers, "Content-Type": "application/json", Prefer: "return=representation" },
      body: JSON.stringify({ name, location, notes }),
      cache: "no-store",
    });
  } catch {
    return { error: "Unable to connect while updating the studio. Please try again." };
  }
  if (!response.ok) return { error: await responseError(response, "Unable to update the studio") };
  const rows = (await response.json().catch(() => null)) as StudioRow[] | null;
  if (!rows?.[0]) return { error: "The studio could not be found or its updated details could not be loaded." };
  revalidatePath("/dashboard/schedule");
  return { studio: rows[0] };
}

export async function addStudioSlot(formData: FormData): Promise<{ slot?: StudioSlot; error?: string }> {
  const context = await getBandContext();
  if (!context) return { error: "You must be a confirmed band member to add studio availability." };
  if (!context.isAdmin) return { error: "Only admins can manage studio availability." };

  const studioId = String(formData.get("studioId") ?? "");
  const slotType = String(formData.get("slotType") ?? "");
  const startTime = String(formData.get("startTime") ?? "");
  const endTime = String(formData.get("endTime") ?? "");
  if (!studioId) return { error: "Choose a studio." };
  if (!/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(startTime) || !/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(endTime) || endTime <= startTime) {
    return { error: "Enter a valid start and end time. The end must be later than the start." };
  }

  let weekday: number | null = null;
  let slotDate: string | null = null;
  if (slotType === "weekly") {
    const weekdayValue = String(formData.get("weekday") ?? "");
    weekday = Number(weekdayValue);
    if (!weekdayValue || !Number.isInteger(weekday) || weekday < 0 || weekday > 6) return { error: "Choose a weekday." };
  } else if (slotType === "date") {
    slotDate = String(formData.get("slotDate") ?? "");
    const parsedDate = new Date(`${slotDate}T00:00:00.000Z`);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(slotDate) || !Number.isFinite(parsedDate.getTime()) || parsedDate.toISOString().slice(0, 10) !== slotDate) {
      return { error: "Choose a valid date." };
    }
  } else {
    return { error: "Choose whether this availability repeats weekly or is for a specific date." };
  }

  const studioResponse = await fetch(`${context.url}/rest/v1/studios?select=id&id=eq.${encodeURIComponent(studioId)}&band_id=eq.${encodeURIComponent(context.bandId)}&limit=1`, { headers: context.headers, cache: "no-store" });
  const studios = (await studioResponse.json().catch(() => [])) as { id?: string }[];
  if (!studioResponse.ok) return { error: "Unable to verify that the studio belongs to your band." };
  if (!studios[0]?.id) return { error: "That studio was not found in your band." };

  const roomName = String(formData.get("roomName") ?? "").trim() || null;

  let response: Response;
  try {
    response = await fetch(`${context.url}/rest/v1/studio_slots`, {
      method: "POST",
      headers: { ...context.headers, "Content-Type": "application/json", Prefer: "return=representation" },
      body: JSON.stringify({ band_id: context.bandId, studio_id: studioId, room_name: roomName, weekday, slot_date: slotDate, start_time: startTime, end_time: endTime }),
      cache: "no-store",
    });
  } catch {
    return { error: "Unable to connect while saving studio availability. Please try again." };
  }
  if (!response.ok) return { error: await responseError(response, "Unable to save studio availability") };
  const rows = (await response.json().catch(() => null)) as StudioSlot[] | null;
  if (!rows?.[0]) return { error: "Availability was saved, but its details could not be loaded." };
  revalidatePath("/dashboard/schedule");
  return { slot: rows[0] };
}

export async function deleteStudio(studioId: string): Promise<{ error?: string }> {
  const context = await getBandContext();
  if (!context) return { error: "You must be a confirmed band member to remove a studio." };
  if (!context.isAdmin) return { error: "Only admins can manage studios." };
  if (!studioId) return { error: "Choose a studio to remove." };

  let response: Response;
  try {
    response = await fetch(`${context.url}/rest/v1/studios?id=eq.${encodeURIComponent(studioId)}&band_id=eq.${encodeURIComponent(context.bandId)}`, {
      method: "DELETE",
      headers: { ...context.headers, Prefer: "return=minimal" },
      cache: "no-store",
    });
  } catch {
    return { error: "Unable to connect while removing the studio. Please try again." };
  }
  if (!response.ok) return { error: await responseError(response, "Unable to remove the studio") };
  revalidatePath("/dashboard/schedule");
  return {};
}

export async function deleteStudioSlot(studioId: string, slotId: string): Promise<{ error?: string }> {
  const context = await getBandContext();
  if (!context) return { error: "You must be a confirmed band member to remove studio availability." };
  if (!context.isAdmin) return { error: "Only admins can manage studio availability." };
  if (!studioId || !slotId) return { error: "Choose an availability slot to remove." };

  let response: Response;
  try {
    response = await fetch(`${context.url}/rest/v1/studio_slots?id=eq.${encodeURIComponent(slotId)}&studio_id=eq.${encodeURIComponent(studioId)}&band_id=eq.${encodeURIComponent(context.bandId)}`, {
      method: "DELETE",
      headers: { ...context.headers, Prefer: "return=minimal" },
      cache: "no-store",
    });
  } catch {
    return { error: "Unable to connect while removing studio availability. Please try again." };
  }
  if (!response.ok) return { error: await responseError(response, "Unable to remove studio availability") };
  revalidatePath("/dashboard/schedule");
  return {};
}
