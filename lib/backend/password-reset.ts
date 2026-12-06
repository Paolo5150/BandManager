"use server";

import { getRequestOrigin } from "@/lib/backend/request-origin";
import { saveSession } from "@/lib/backend/session";
import { isValidEmailAddress } from "@/lib/email";

type AuthError = { msg?: string; message?: string; error_description?: string };

function getErrorMessage(body: AuthError | null): string | undefined {
  return body?.msg ?? body?.message ?? body?.error_description;
}

export async function requestPasswordReset(formData: FormData): Promise<{ error?: string }> {
  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  if (!isValidEmailAddress(email)) return { error: "Enter a valid email address." };

  const origin = await getRequestOrigin();
  if (!origin) return { error: "Unable to determine the current site address. Please try again." };

  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_PUBLISHABLE_KEY;
  if (!url || !key) return { error: "Supabase is not configured on the server." };

  let response: Response;
  try {
    response = await fetch(`${url}/auth/v1/recover?redirect_to=${encodeURIComponent(`${origin}/auth/reset-password`)}`, {
      method: "POST",
      headers: { apikey: key, "Content-Type": "application/json" },
      body: JSON.stringify({ email }),
      cache: "no-store",
    });
  } catch {
    return { error: "Unable to send a password reset email. Please try again." };
  }

  if (!response.ok) {
    const body = (await response.json().catch(() => null)) as AuthError | null;
    return { error: getErrorMessage(body) ?? "Unable to send a password reset email. Please try again." };
  }
  return {};
}

export async function completePasswordReset(formData: FormData): Promise<{ error?: string; success?: boolean }> {
  const tokenHash = String(formData.get("token_hash") ?? "").trim();
  const password = String(formData.get("password") ?? "");
  const confirmPassword = String(formData.get("confirmPassword") ?? "");
  if (!tokenHash) return { error: "This password reset link is invalid or expired. Request a new one." };
  if (password.length < 8) return { error: "Password must be at least 8 characters." };
  if (password !== confirmPassword) return { error: "Passwords do not match." };

  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_PUBLISHABLE_KEY;
  if (!url || !key) return { error: "Supabase is not configured on the server." };

  let verifyResponse: Response;
  try {
    verifyResponse = await fetch(`${url}/auth/v1/verify`, {
      method: "POST",
      headers: { apikey: key, "Content-Type": "application/json" },
      body: JSON.stringify({ token_hash: tokenHash, type: "recovery" }),
      cache: "no-store",
    });
  } catch {
    return { error: "Unable to verify this password reset link. Please try again." };
  }

  const session = (await verifyResponse.json().catch(() => null)) as
    | { access_token?: string; refresh_token?: string }
    | null;
  if (!verifyResponse.ok || !session?.access_token) {
    return { error: "This password reset link is invalid or expired. Request a new one." };
  }

  await saveSession(session.access_token, session.refresh_token);

  let updateResponse: Response;
  try {
    updateResponse = await fetch(`${url}/auth/v1/user`, {
      method: "PUT",
      headers: {
        apikey: key,
        Authorization: `Bearer ${session.access_token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ password }),
      cache: "no-store",
    });
  } catch {
    return { error: "Unable to update your password. Please try again." };
  }

  if (!updateResponse.ok) {
    const body = (await updateResponse.json().catch(() => null)) as AuthError | null;
    return { error: getErrorMessage(body) ?? "Unable to update your password. Please try again." };
  }

  return { success: true };
}
