import { connection } from "next/server";
import { redirect } from "next/navigation";
import { getAccessToken } from "@/lib/backend/session";
import AuthForm from "@/app/auth-form";

export const instant = false;

export default async function OnboardingPage() {
  await connection();
  const token = await getAccessToken();
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_PUBLISHABLE_KEY;
  const secretKey = process.env.SUPABASE_SECRET_KEY;
  if (!token || !url || !key || !secretKey) redirect("/");

  const authResponse = await fetch(`${url}/auth/v1/user`, {
    headers: { apikey: key, Authorization: `Bearer ${token}` },
    cache: "no-store",
  });
  const user = (await authResponse.json().catch(() => null)) as
    | { id?: string; user_metadata?: { name?: string } }
    | null;
  if (!authResponse.ok || !user?.id) redirect("/");

  const membershipResponse = await fetch(
    `${url}/rest/v1/memberships?select=id,confirmed&user_id=eq.${encodeURIComponent(user.id)}&order=confirmed.desc.nullslast&limit=1`,
    { headers: { apikey: secretKey, Authorization: `Bearer ${secretKey}` }, cache: "no-store" },
  );
  if (!membershipResponse.ok) throw new Error("Unable to check your band membership.");

  const memberships = (await membershipResponse.json().catch(() => null)) as
    | { id?: string; confirmed?: boolean | string }[]
    | null;
  if (memberships?.[0]) {
    const confirmed = memberships[0].confirmed === true || memberships[0].confirmed === "true";
    redirect(confirmed ? "/dashboard" : "/pending-confirmation");
  }

  return (
    <main className="flex min-h-screen flex-1 items-center justify-center px-5 py-10 sm:px-8">
      <AuthForm initialUserId={user.id} initialDisplayName={user.user_metadata?.name ?? ""} />
    </main>
  );
}
