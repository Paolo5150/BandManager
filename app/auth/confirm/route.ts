import { NextResponse, type NextRequest } from "next/server";
import { ACCESS_COOKIE, cookieOptions, REFRESH_COOKIE } from "@/lib/backend/auth-tokens";

type VerificationResponse = {
  access_token?: string;
  refresh_token?: string;
  user?: { id?: string; user_metadata?: { name?: string } };
};

function redirectWithSession(request: NextRequest, path: string, session?: VerificationResponse) {
  const response = NextResponse.redirect(new URL(path, request.url));
  if (session?.access_token) response.cookies.set(ACCESS_COOKIE, session.access_token, cookieOptions);
  if (session?.refresh_token) response.cookies.set(REFRESH_COOKIE, session.refresh_token, cookieOptions);
  return response;
}

export async function GET(request: NextRequest) {
  const requestUrl = new URL(request.url);
  const tokenHash = requestUrl.searchParams.get("token_hash");
  const type = requestUrl.searchParams.get("type");
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_PUBLISHABLE_KEY;

  if (!tokenHash || !["email", "signup"].includes(type ?? "") || !url || !key) {
    return redirectWithSession(request, "/?authError=confirmation-failed");
  }

  let verifyResponse: Response;
  try {
    verifyResponse = await fetch(`${url}/auth/v1/verify`, {
      method: "POST",
      headers: { apikey: key, "Content-Type": "application/json" },
      body: JSON.stringify({ token_hash: tokenHash, type }),
      cache: "no-store",
    });
  } catch {
    return redirectWithSession(request, "/?authError=confirmation-failed");
  }

  const session = (await verifyResponse.json().catch(() => null)) as VerificationResponse | null;
  if (!verifyResponse.ok || !session?.access_token || !session.user?.id) {
    return redirectWithSession(request, "/?authError=confirmation-failed");
  }

  const secretKey = process.env.SUPABASE_SECRET_KEY;
  if (!secretKey) return redirectWithSession(request, "/?authError=membership-check-failed", session);

  const inviteBandId = requestUrl.searchParams.get("bandId");
  if (inviteBandId) {
    if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(inviteBandId)) {
      return redirectWithSession(request, "/?authError=invite-failed", session);
    }

    let bandResponse: Response;
    try {
      bandResponse = await fetch(
        `${url}/rest/v1/bands?select=id&id=eq.${encodeURIComponent(inviteBandId)}&limit=1`,
        { headers: { apikey: secretKey, Authorization: `Bearer ${secretKey}` }, cache: "no-store" },
      );
    } catch {
      return redirectWithSession(request, `/onboarding?bandId=${encodeURIComponent(inviteBandId)}&inviteError=retry`, session);
    }
    const bands = (await bandResponse.json().catch(() => [])) as { id?: string }[];
    if (!bandResponse.ok || bands[0]?.id !== inviteBandId) {
      return redirectWithSession(request, "/?authError=invite-failed", session);
    }

    let existingMembershipResponse: Response;
    try {
      existingMembershipResponse = await fetch(
        `${url}/rest/v1/memberships?select=id&user_id=eq.${encodeURIComponent(session.user.id)}&band_id=eq.${encodeURIComponent(inviteBandId)}&limit=1`,
        { headers: { apikey: secretKey, Authorization: `Bearer ${secretKey}` }, cache: "no-store" },
      );
    } catch {
      return redirectWithSession(request, `/onboarding?bandId=${encodeURIComponent(inviteBandId)}&inviteError=retry`, session);
    }
    const existingMemberships = (await existingMembershipResponse.json().catch(() => [])) as { id?: string }[];
    if (!existingMembershipResponse.ok) {
      return redirectWithSession(request, `/onboarding?bandId=${encodeURIComponent(inviteBandId)}&inviteError=retry`, session);
    }

    if (!existingMemberships[0]?.id) {
      let createMembershipResponse: Response;
      try {
        createMembershipResponse = await fetch(`${url}/rest/v1/memberships`, {
          method: "POST",
          headers: {
            apikey: secretKey,
            Authorization: `Bearer ${secretKey}`,
            "Content-Type": "application/json",
            Prefer: "return=minimal",
          },
          body: JSON.stringify({
            user_id: session.user.id,
            band_id: inviteBandId,
            role: "member",
            display_name: session.user.user_metadata?.name?.trim() || null,
            phone: null,
            confirmed: false,
          }),
          cache: "no-store",
        });
      } catch {
        return redirectWithSession(request, `/onboarding?bandId=${encodeURIComponent(inviteBandId)}&inviteError=retry`, session);
      }

      if (!createMembershipResponse.ok) {
        return redirectWithSession(request, `/onboarding?bandId=${encodeURIComponent(inviteBandId)}&inviteError=retry`, session);
      }
    }
  }

  let membershipResponse: Response;
  try {
    membershipResponse = await fetch(
      `${url}/rest/v1/memberships?select=id,confirmed&user_id=eq.${encodeURIComponent(session.user.id)}&order=confirmed.desc.nullslast,created_at.asc,id.asc&limit=1`,
      { headers: { apikey: secretKey, Authorization: `Bearer ${secretKey}` }, cache: "no-store" },
    );
  } catch {
    return redirectWithSession(request, "/?authError=membership-check-failed", session);
  }

  if (!membershipResponse.ok) {
    return redirectWithSession(request, "/?authError=membership-check-failed", session);
  }

  const memberships = (await membershipResponse.json().catch(() => null)) as
    | { id?: string; confirmed?: boolean | string }[]
    | null;
  const membership = memberships?.[0];
  const confirmed = membership?.confirmed === true || membership?.confirmed === "true";
  const destination = membership ? confirmed ? "/dashboard" : "/pending-confirmation" : "/onboarding";
  return redirectWithSession(request, destination, session);
}
