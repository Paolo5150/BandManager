"use server";

import { saveSession } from "@/lib/backend/session";
import { isValidEmailAddress } from "@/lib/email";
import { normalizePhoneNumber } from "@/lib/phone";

type LoginResult = {
  error?: string;
  userId?: string;
  hasBand?: boolean;
  displayName?: string;
  confirmed?: boolean;
};

export async function login(
  formData: FormData,
): Promise<LoginResult> {
  const identifier = String(formData.get("identifier") ?? formData.get("phone") ?? "").trim();
  const password = String(formData.get("password") ?? "");
  const isEmail = identifier.includes("@");
  const normalizedPhone = isEmail ? null : normalizePhoneNumber(identifier);
  if (isEmail && !isValidEmailAddress(identifier)) {
    return { error: "Enter a valid email address." };
  }
  if (!isEmail && !normalizedPhone) {
    return { error: "Enter a valid Australian mobile number, for example 0412 345 678." };
  }
  if (!password) return { error: "Enter your password." };

  const supabaseUrl = process.env.SUPABASE_URL;
  const publishableKey = process.env.SUPABASE_PUBLISHABLE_KEY;
  const secretKey = process.env.SUPABASE_SECRET_KEY;

  if (!supabaseUrl || !publishableKey || !secretKey) {
    return { error: "Supabase is not configured on the server." };
  }

  const authResponse = await fetch(`${supabaseUrl}/auth/v1/token?grant_type=password`, {
    method: "POST",
    headers: {
      apikey: publishableKey,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(isEmail ? { email: identifier.toLowerCase(), password } : { phone: normalizedPhone, password }),
    cache: "no-store",
  });

  const authBody = (await authResponse.json().catch(() => null)) as
    | { user?: { id?: string; user_metadata?: { name?: string } }; access_token?: string; refresh_token?: string; msg?: string; error_description?: string; error_code?: string; code?: string }
    | null;

  if (!authResponse.ok || !authBody?.user?.id) {
    const authError = [authBody?.error_code, authBody?.code, authBody?.msg, authBody?.error_description]
      .filter(Boolean)
      .join(" ")
      .toLowerCase();
    if (isEmail && (authError.includes("email_not_confirmed") || authError.includes("email not confirmed"))) {
      return { error: "Please confirm your email first" };
    }
    return { error: "Invalid credentials" };
  }

  await saveSession(authBody.access_token, authBody.refresh_token);

  const membershipResponse = await fetch(
    `${supabaseUrl}/rest/v1/memberships?select=id,confirmed&user_id=eq.${encodeURIComponent(authBody.user.id)}&order=confirmed.desc.nullslast,created_at.asc,id.asc&limit=1`,
    {
      headers: {
        apikey: secretKey,
        Authorization: `Bearer ${secretKey}`,
      },
      cache: "no-store",
    },
  );

  if (!membershipResponse.ok) {
    return { error: "Logged in, but we could not check your band membership." };
  }

  const memberships = (await membershipResponse.json().catch(() => null)) as
    | { id: string; confirmed?: boolean | string }[]
    | null;

  const confirmed = memberships?.[0]?.confirmed === true || memberships?.[0]?.confirmed === "true";

  return {
    userId: authBody.user.id,
    hasBand: Boolean(memberships?.length),
    displayName: authBody.user.user_metadata?.name ?? "",
    confirmed,
  };
}