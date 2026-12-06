import AuthForm from "./auth-form";
import { connection } from "next/server";
import { getInvitedBandName } from "@/lib/backend/invitation";

export const instant = false;

export default async function Home({
  searchParams,
}: {
  searchParams: Promise<{ bandId?: string; authError?: string }>;
}) {
  await connection();
  const { bandId, authError } = await searchParams;
  const invitedBandName = await getInvitedBandName(bandId);
  const initialErrorMessage = authError === "confirmation-failed"
    ? "This confirmation link is invalid or expired. Please sign up again or log in."
    : authError === "membership-check-failed"
      ? "Your email is confirmed, but we could not check your band membership. Please log in and try again."
      : authError === "invite-failed"
        ? "This band invitation is invalid or unavailable. Please ask a band admin for a new link."
      : undefined;

  return (
    <main className="flex min-h-screen flex-1 items-center justify-center px-5 py-10 sm:px-8">
      <AuthForm inviteBandId={bandId} invitedBandName={invitedBandName ?? undefined} initialErrorMessage={initialErrorMessage} />
    </main>
  );
}
