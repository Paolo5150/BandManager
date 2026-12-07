"use client";

import Link from "next/link";
import { useState } from "react";
import Image from "next/image";
import { completePasswordReset } from "@/lib/backend/password-reset";
import LoadingSpinner from "@/app/dashboard/loading-spinner";

export default function ResetPasswordForm({ tokenHash }: { tokenHash: string }) {
  const [message, setMessage] = useState("");
  const [isError, setIsError] = useState(!tokenHash);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isComplete, setIsComplete] = useState(false);

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!tokenHash || isSubmitting) return;
    setIsSubmitting(true);
    setMessage("");
    setIsError(false);
    const formData = new FormData(event.currentTarget);
    formData.set("token_hash", tokenHash);
    try {
      const result = await completePasswordReset(formData);
      if (result.error) {
        setMessage(result.error);
        setIsError(true);
      } else {
        setIsComplete(true);
      }
    } catch {
      setMessage("Unable to update your password. Please try again.");
      setIsError(true);
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-[#f8f5f1] px-5 py-10 sm:px-8">
      <section className="w-full max-w-md rounded-3xl border border-[#e8e1e9] bg-white p-7 shadow-[0_24px_70px_rgba(52,38,24,0.10)] sm:p-9">
        <div className="mb-7 flex items-center gap-3">
          <div className="relative h-11 w-11 shrink-0 overflow-hidden rounded-2xl shadow-lg shadow-orange-200">
            <Image src="/bmlogo.png" alt="BandManager logo" fill sizes="44px" className="object-contain" />
          </div>
          <span className="text-xl font-semibold tracking-tight text-[#17202a]">BandManager</span>
        </div>
        {isComplete ? (
          <>
            <h1 className="text-3xl font-semibold tracking-tight text-[#17202a]">Password updated</h1>
            <p className="mt-2 text-sm leading-6 text-[#69727d]">Your password has been changed. You can now sign in.</p>
            <Link href="/" className="mt-7 flex h-12 items-center justify-center rounded-xl bg-[#ff6b35] text-sm font-semibold text-white">Back to sign in</Link>
          </>
        ) : tokenHash ? (
          <>
            <h1 className="text-3xl font-semibold tracking-tight text-[#17202a]">Set a new password</h1>
            <p className="mt-2 text-sm leading-6 text-[#69727d]">Choose a password with at least 8 characters.</p>
            <form onSubmit={(event) => void submit(event)} className="mt-7 space-y-5">
              <label className="block text-sm font-medium text-[#303942]">New password<input name="password" type="password" autoComplete="new-password" minLength={8} required className="mt-2 h-12 w-full rounded-xl border border-[#ddd8d1] bg-[#fcfbf9] px-4 text-[#17202a] outline-none focus:border-[#ff6b35] focus:ring-4 focus:ring-orange-100" /></label>
              <label className="block text-sm font-medium text-[#303942]">Confirm new password<input name="confirmPassword" type="password" autoComplete="new-password" minLength={8} required className="mt-2 h-12 w-full rounded-xl border border-[#ddd8d1] bg-[#fcfbf9] px-4 text-[#17202a] outline-none focus:border-[#ff6b35] focus:ring-4 focus:ring-orange-100" /></label>
              <button type="submit" disabled={isSubmitting} className="flex h-12 w-full items-center justify-center rounded-xl bg-[#ff6b35] px-5 text-sm font-semibold text-white disabled:cursor-not-allowed disabled:opacity-60">{isSubmitting ? <LoadingSpinner label="Updating password..." /> : "Update password"}</button>
            </form>
            {message && <p className={`mt-5 rounded-xl px-4 py-3 text-sm leading-5 ${isError ? "bg-[#fff4ed] text-[#a04420]" : "bg-[#eefbf4] text-[#24734b]"}`} role="status">{message}</p>}
          </>
        ) : (
          <>
            <h1 className="text-3xl font-semibold tracking-tight text-[#17202a]">Invalid reset link</h1>
            <p className="mt-2 text-sm leading-6 text-[#69727d]">This password reset link is missing or invalid. Request a new one and try again.</p>
            <Link href="/" className="mt-7 flex h-12 items-center justify-center rounded-xl bg-[#ff6b35] text-sm font-semibold text-white">Back to sign in</Link>
          </>
        )}
      </section>
    </main>
  );
}
