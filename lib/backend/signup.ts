"use server";

import { isValidEmailAddress } from "@/lib/email";
import { getRequestOrigin } from "@/lib/backend/request-origin";

type SignupInput = {
  name: string;
  email: string;
  password: string;
  confirmPassword: string;
};

type SignupResult = {
  error?: string;
  userId?: string;
  displayName?: string;
  email?: string;
};

export async function signup({
  name,
  email,
  password,
  confirmPassword,
}: SignupInput): Promise<SignupResult> {
  const normalizedEmail = email.trim().toLowerCase();
  if (!isValidEmailAddress(normalizedEmail)) return { error: "Enter a valid email address." };
  if (password.length < 8) return { error: "Password must be at least 8 characters." };
  if (password !== confirmPassword) return { error: "Passwords do not match." };
  if (!name.trim()) return { error: "Enter your name." };

  const origin = await getRequestOrigin();
  if (!origin) return { error: "Unable to determine the current site address. Please try again." };

  const supabaseUrl = process.env.SUPABASE_URL;
  const publishableKey = process.env.SUPABASE_PUBLISHABLE_KEY;

  if (!supabaseUrl || !publishableKey) {
    return { error: "Supabase is not configured on the server." };
  }

  const redirectTo = `${origin}/auth/confirm`;
  const response = await fetch(`${supabaseUrl}/auth/v1/signup?redirect_to=${encodeURIComponent(redirectTo)}`, {
    method: "POST",
    headers: {
      apikey: publishableKey,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      email: normalizedEmail,
      password,
      data: { name: name.trim() },
    }),
    cache: "no-store",
  });

  if (!response.ok) {
    const body = (await response.json().catch(() => null)) as
      | { msg?: string; message?: string; error_description?: string }
      | null;

    return {
      error:
        body?.msg ??
        body?.message ??
        body?.error_description ??
        "Unable to create your account.",
    };
  }

  const body = (await response.json().catch(() => null)) as
    | { id?: string; user?: { id?: string } }
    | null;

  return { userId: body?.user?.id ?? body?.id, displayName: name.trim(), email: normalizedEmail };
}