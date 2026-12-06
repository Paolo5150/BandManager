import { Suspense } from "react";
import ResetPasswordForm from "./reset-password-form";

async function ResetPasswordPageContent({
  searchParams,
}: {
  searchParams: Promise<{ token_hash?: string }>;
}) {
  const { token_hash: tokenHash } = await searchParams;
  return <ResetPasswordForm tokenHash={tokenHash ?? ""} />;
}

export default function ResetPasswordPage({
  searchParams,
}: {
  searchParams: Promise<{ token_hash?: string }>;
}) {
  return (
    <Suspense
      fallback={
        <main className="flex min-h-screen items-center justify-center bg-[#f8f5f1] px-5">
          <p className="text-sm text-[#69727d]">Loading password reset...</p>
        </main>
      }
    >
      <ResetPasswordPageContent searchParams={searchParams} />
    </Suspense>
  );
}
