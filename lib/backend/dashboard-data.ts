"use server";

import { clearSession, getAccessToken } from "@/lib/backend/session";
import { getBandContext } from "@/lib/backend/band-context";
import { redirect } from "next/navigation";

type DashboardData = {
  userName: string;
  bandName: string;
  bandId: string;
  isAdmin: boolean;
};

export async function logout(): Promise<void> {
  await clearSession();
  redirect("/");
}

export async function getDashboardData(): Promise<DashboardData> {
  const token = await getAccessToken();
  const supabaseUrl = process.env.SUPABASE_URL;
  const secretKey = process.env.SUPABASE_SECRET_KEY;

  if (!supabaseUrl || !secretKey) {
    return { userName: "Band member", bandName: "Your band", bandId: "", isAdmin: false };
  }
  // Not signed in (or session expired): go to login, not "waiting for confirmation".
  if (!token) redirect("/");

  const authResponse = await fetch(`${supabaseUrl}/auth/v1/user`, {
    headers: {
      apikey: process.env.SUPABASE_PUBLISHABLE_KEY ?? secretKey,
      Authorization: `Bearer ${token}`,
    },
    cache: "no-store",
  });
  const authUser = (await authResponse.json().catch(() => null)) as
    | { id?: string; user_metadata?: { name?: string } }
    | null;
  if (!authResponse.ok || !authUser?.id) redirect("/");

  const context = await getBandContext();
  if (!context) redirect("/pending-confirmation");
  const bandResponse = await fetch(
    `${context.url}/rest/v1/bands?select=name&id=eq.${encodeURIComponent(context.bandId)}&limit=1`,
    { headers: context.headers, cache: "no-store" },
  );
  if (!bandResponse.ok) throw new Error("Unable to load your band.");
  const bands = (await bandResponse.json().catch(() => null)) as { name?: string }[] | null;
  if (!bands?.[0]?.name) throw new Error("Unable to load your band.");

  return {
    userName: authUser?.user_metadata?.name || "Band member",
    bandName: bands[0].name,
    bandId: context.bandId,
    isAdmin: context.isAdmin,
  };
}