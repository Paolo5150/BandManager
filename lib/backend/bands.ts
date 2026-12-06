"use server";

import { revalidatePath } from "next/cache";
import { getBandContext } from "@/lib/backend/band-context";

export async function updateBandName(formData: FormData): Promise<{ name?: string; error?: string }> {
  let context: Awaited<ReturnType<typeof getBandContext>>;
  try {
    context = await getBandContext();
  } catch {
    return { error: "Unable to verify your band membership. Please try again." };
  }
  if (!context) return { error: "You must be a confirmed band member to update the band name." };
  if (!context.isAdmin) return { error: "Only band admins can update the band name." };

  const name = String(formData.get("name") ?? "").trim();
  if (!name) return { error: "Enter a band name." };
  if (name.length > 100) return { error: "Band names must be 100 characters or fewer." };

  let response: Response;
  try {
    response = await fetch(`${context.url}/rest/v1/bands?id=eq.${encodeURIComponent(context.bandId)}`, {
      method: "PATCH",
      headers: { ...context.headers, "Content-Type": "application/json", Prefer: "return=representation" },
      body: JSON.stringify({ name }),
      cache: "no-store",
    });
  } catch {
    return { error: "Unable to connect while updating the band name. Please try again." };
  }

  if (!response.ok) {
    const body = (await response.json().catch(() => null)) as { message?: string; details?: string } | null;
    const detail = [body?.message, body?.details].filter(Boolean).join(" — ");
    return { error: `Unable to update the band name${detail ? `: ${detail}` : ` (HTTP ${response.status})`}` };
  }

  const rows = (await response.json().catch(() => null)) as { name?: string }[] | null;
  if (!rows?.[0]?.name) return { error: "The band name could not be updated or loaded." };

  revalidatePath("/dashboard");
  return { name: rows[0].name };
}
