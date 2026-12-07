"use client";

import { FormEvent, useState } from "react";
import { useRouter } from "next/navigation";
import Image from "next/image";
import { signup } from "@/lib/backend/signup";
import { createBand } from "@/lib/backend/create-band";
import { login } from "@/lib/backend/login";
import { requestPasswordReset } from "@/lib/backend/password-reset";
import LoadingSpinner from "./dashboard/loading-spinner";

type Mode = "signup" | "login" | "forgot-password";

export default function AuthForm({
  inviteBandId: initialInviteBandId,
  invitedBandName,
  initialUserId,
  initialDisplayName,
  initialErrorMessage,
}: {
  inviteBandId?: string;
  invitedBandName?: string;
  initialUserId?: string;
  initialDisplayName?: string;
  initialErrorMessage?: string;
}) {
  const router = useRouter();
  const [mode, setMode] = useState<Mode>(initialUserId ? "login" : "signup");
  const [message, setMessage] = useState(initialErrorMessage ?? "");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isError, setIsError] = useState(Boolean(initialErrorMessage));
  const [userId, setUserId] = useState<string | undefined>(initialUserId);
  const [bandName, setBandName] = useState("");
  const [displayName, setDisplayName] = useState(initialDisplayName ?? "");
  const [phoneNumber, setPhoneNumber] = useState("");
  const [signupSubmitted, setSignupSubmitted] = useState(false);
  const [signupEmail, setSignupEmail] = useState("");
  const [resetSubmitted, setResetSubmitted] = useState(false);
  const [resetEmail, setResetEmail] = useState("");
  const inviteBandId = initialInviteBandId ?? "";
  const isSignup = mode === "signup";
  const isForgotPassword = mode === "forgot-password";

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    setIsSubmitting(true);
    setIsError(false);
    setMessage("");

    try {
      if (isForgotPassword) {
        const result = await requestPasswordReset(formData);
        if (result.error) {
          setIsError(true);
          setMessage(result.error);
        } else {
          setResetEmail(String(formData.get("email") ?? "").trim());
          setResetSubmitted(true);
        }
        return;
      }

      if (isSignup) {
        const name = String(formData.get("name") ?? "").trim();
        const email = String(formData.get("email") ?? "").trim();
        const result = await signup({
          name,
          email,
          password: String(formData.get("password") ?? ""),
          confirmPassword: String(formData.get("confirmPassword") ?? ""),
          inviteBandId: inviteBandId || undefined,
        });

        if (result.error) {
          setIsError(true);
          setMessage(result.error);
          return;
        }

        setSignupEmail(result.email ?? email);
        setSignupSubmitted(true);
        return;
      }

      const identifier = String(formData.get("identifier") ?? "").trim();
      const result = await login(formData);
      if (result.error) {
        setIsError(true);
        setMessage(result.error);
      } else if (inviteBandId && result.userId) {
        const membershipResult = await createBand(
          "",
          result.userId,
          result.displayName ?? "",
          identifier.includes("@") ? "" : identifier,
          inviteBandId,
        );

        if (membershipResult.error) {
          setIsError(true);
          setMessage(membershipResult.error);
        } else {
          router.push(result.confirmed === false ? "/pending-confirmation" : "/dashboard");
        }
      } else if (result.userId && !result.hasBand) {
        setUserId(result.userId);
        setDisplayName(result.displayName ?? "");
        setPhoneNumber(identifier.includes("@") ? "" : identifier);
        setMessage("");
      } else {
        window.location.assign(result.confirmed === false ? "/pending-confirmation" : "/dashboard");
      }
    } catch {
      setIsError(true);
      setMessage(isSignup
        ? "Something went wrong while creating your account."
        : isForgotPassword
          ? "Unable to send a password reset email. Please try again."
          : "Something went wrong while logging in.");
    } finally {
      setIsSubmitting(false);
    }
  }

  async function handleBandSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!userId || isSubmitting) return;
    setIsSubmitting(true);
    setIsError(false);
    setMessage("");
    try {
      const result = await createBand(bandName.trim(), userId, displayName, phoneNumber, inviteBandId || undefined);
      if (result.error) {
        setMessage(result.error);
        setIsError(true);
      } else {
        router.push(inviteBandId ? "/pending-confirmation" : "/dashboard");
      }
    } catch {
      setMessage("Something went wrong while creating your band.");
      setIsError(true);
    } finally {
      setIsSubmitting(false);
    }
  }

  function switchMode(nextMode: Mode) {
    setMode(nextMode);
    setMessage("");
    setIsError(false);
    setSignupSubmitted(false);
    setResetSubmitted(false);
  }

  return (
    <section className="w-full max-w-md">
      <div className="mb-8 flex items-center gap-3">
        <div className="relative h-11 w-11 shrink-0 overflow-hidden rounded-2xl shadow-lg shadow-orange-200">
          <Image
            src="/bmlogo.png"
            alt="BandManager logo"
            fill
            sizes="44px"
            className="object-contain"
          />
        </div>
        <span className="text-xl font-semibold tracking-tight text-[#17202a]">BandManager</span>
      </div>
      <div className="rounded-3xl border border-[#e8e1d9] bg-white p-7 shadow-[0_24px_70px_rgba(52,38,24,0.10)] sm:p-9">
        {initialInviteBandId && invitedBandName && !userId && (
          <div className="mb-6 rounded-2xl border border-[#f0d4c5] bg-[#fff8f3] px-4 py-3.5" role="status">
            <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[#e95a27]">Band invitation</p>
            <p className="mt-1 text-sm leading-5 text-[#69727d]">You&apos;ve been invited to join <strong className="font-semibold text-[#17202a]">{invitedBandName}</strong>.</p>
            <p className="mt-1 text-xs text-[#69727d]">Sign up or log in to accept the invitation.</p>
          </div>
        )}
        {signupSubmitted ? (
          <>
            <p className="mb-3 text-sm font-semibold uppercase tracking-[0.18em] text-[#ff6b35]">Email confirmation</p>
            <h1 className="text-3xl font-semibold tracking-tight text-[#17202a]">Check your email to confirm your account</h1>
            <p className="mt-2 text-sm leading-6 text-[#69727d]">We sent a confirmation link to <strong className="font-semibold text-[#17202a]">{signupEmail}</strong>. You can sign in after confirming your email.</p>
            {message && <p className="mt-5 rounded-xl bg-[#fff4ed] px-4 py-3 text-sm leading-5 text-[#a04420]" role="alert">{message}</p>}
            <button type="button" onClick={() => switchMode("login")} className="mt-7 h-12 w-full rounded-xl bg-[#ff6b35] text-sm font-semibold text-white">Back to sign in</button>
          </>
        ) : resetSubmitted ? (
          <>
            <p className="mb-3 text-sm font-semibold uppercase tracking-[0.18em] text-[#ff6b35]">Password recovery</p>
            <h1 className="text-3xl font-semibold tracking-tight text-[#17202a]">Check your email</h1>
            <p className="mt-2 text-sm leading-6 text-[#69727d]">If an account exists for <strong className="font-semibold text-[#17202a]">{resetEmail}</strong>, you&apos;ll receive a password reset link.</p>
            <button type="button" onClick={() => switchMode("login")} className="mt-7 h-12 w-full rounded-xl bg-[#ff6b35] text-sm font-semibold text-white">Back to sign in</button>
          </>
        ) : userId ? (
          <>
            <p className="mb-3 text-sm font-semibold uppercase tracking-[0.18em] text-[#ff6b35]">One last step</p>
            <h1 className="text-3xl font-semibold tracking-tight text-[#17202a]">{inviteBandId ? "Accept your invitation" : "Create your band"}</h1>
            <p className="mt-2 text-sm leading-6 text-[#69727d]">{inviteBandId ? `Join ${invitedBandName || "your invited band"} to get started.` : "Give your band a name to get started."}</p>
            <form onSubmit={(event) => void handleBandSubmit(event)} className="mt-7 space-y-5">
              {!inviteBandId && <label className="block text-sm font-medium text-[#303942]">Band name<input value={bandName} onChange={(event) => setBandName(event.target.value)} type="text" placeholder="The Midnight Signals" required className="mt-2 h-12 w-full rounded-xl border border-[#ddd8d1] bg-[#fcfbf9] px-4 text-[#17202a] outline-none focus:border-[#ff6b35] focus:ring-4 focus:ring-orange-100" /></label>}
              <button type="submit" disabled={isSubmitting} className="h-12 w-full rounded-xl bg-[#ff6b35] text-sm font-semibold text-white disabled:cursor-not-allowed disabled:opacity-60">{isSubmitting ? <LoadingSpinner label={inviteBandId ? "Accepting invitation..." : "Creating band..."} /> : inviteBandId ? "Accept invitation" : "Create band"}</button>
            </form>
            {message && <p className={`mt-5 rounded-xl px-4 py-3 text-sm leading-5 ${isError ? "bg-[#fff4ed] text-[#a04420]" : "bg-[#eefbf4] text-[#24734b]"}`} role="status">{message}</p>}
          </>
        ) : (
          <>
            <div className="mb-7">
              <p className="mb-3 text-sm font-semibold uppercase tracking-[0.18em] text-[#ff6b35]">Your band, together</p>
              <h1 className="text-3xl font-semibold tracking-tight text-[#17202a]">{isForgotPassword ? "Reset your password" : isSignup ? "Set up your band space" : "Welcome back"}</h1>
              <p className="mt-2 text-sm leading-6 text-[#69727d]">{isForgotPassword ? "Enter the email address on your account and we'll send a reset link." : isSignup ? "Keep rehearsals, gigs, and the whole crew in sync." : "Sign in to keep your band moving forward."}</p>
            </div>
            {!isForgotPassword ? (
              <div className="mb-7 grid grid-cols-2 rounded-xl bg-[#f5f2ee] p-1" role="tablist">
                {(["signup", "login"] as const).map((tab) => (
                  <button key={tab} type="button" onClick={() => switchMode(tab)} role="tab" aria-selected={mode === tab} className={`rounded-lg px-4 py-2.5 text-sm font-semibold transition ${mode === tab ? "bg-white text-[#17202a] shadow-sm" : "text-[#69727d] hover:text-[#17202a]"}`}>
                    {tab === "signup" ? "Sign up" : "Log in"}
                  </button>
                ))}
              </div>
            ) : (
              <button type="button" onClick={() => switchMode("login")} className="mb-6 text-sm font-semibold text-[#a04420] hover:underline">Back to log in</button>
            )}
            <form onSubmit={(event) => void handleSubmit(event)} className="space-y-5">
              {isSignup && <label className="block text-sm font-medium text-[#303942]">Your name<input name="name" type="text" autoComplete="name" placeholder="Alex Morgan" required className="mt-2 h-12 w-full rounded-xl border border-[#ddd8d1] bg-[#fcfbf9] px-4 text-[#17202a] outline-none transition placeholder:text-[#a5aaaf] focus:border-[#ff6b35] focus:ring-4 focus:ring-orange-100" /></label>}
              {isSignup ? (
                <label className="block text-sm font-medium text-[#303942]">Email<input name="email" type="email" autoComplete="email" placeholder="you@example.com" required className="mt-2 h-12 w-full rounded-xl border border-[#ddd8d1] bg-[#fcfbf9] px-4 text-[#17202a] outline-none transition placeholder:text-[#a5aaaf] focus:border-[#ff6b35] focus:ring-4 focus:ring-orange-100" /></label>
              ) : isForgotPassword ? (
                <label className="block text-sm font-medium text-[#303942]">Email<input name="email" type="email" autoComplete="email" placeholder="you@example.com" required className="mt-2 h-12 w-full rounded-xl border border-[#ddd8d1] bg-[#fcfbf9] px-4 text-[#17202a] outline-none transition placeholder:text-[#a5aaaf] focus:border-[#ff6b35] focus:ring-4 focus:ring-orange-100" /></label>
              ) : (
                <label className="block text-sm font-medium text-[#303942]">Email or phone<input name="identifier" type="text" autoComplete="username" placeholder="you@example.com or 04xx xxx xxx" required className="mt-2 h-12 w-full rounded-xl border border-[#ddd8d1] bg-[#fcfbf9] px-4 text-[#17202a] outline-none transition placeholder:text-[#a5aaaf] focus:border-[#ff6b35] focus:ring-4 focus:ring-orange-100" /></label>
              )}
              {!isForgotPassword && <label className="block text-sm font-medium text-[#303942]">Password<input name="password" type="password" autoComplete={isSignup ? "new-password" : "current-password"} placeholder={isSignup ? "At least 8 characters" : "Your password"} minLength={isSignup ? 8 : undefined} required className="mt-2 h-12 w-full rounded-xl border border-[#ddd8d1] bg-[#fcfbf9] px-4 text-[#17202a] outline-none transition placeholder:text-[#a5aaaf] focus:border-[#ff6b35] focus:ring-4 focus:ring-orange-100" /></label>}
              {isSignup && <label className="block text-sm font-medium text-[#303942]">Confirm password<input name="confirmPassword" type="password" autoComplete="new-password" placeholder="Enter your password again" minLength={8} required className="mt-2 h-12 w-full rounded-xl border border-[#ddd8d1] bg-[#fcfbf9] px-4 text-[#17202a] outline-none transition placeholder:text-[#a5aaaf] focus:border-[#ff6b35] focus:ring-4 focus:ring-orange-100" /></label>}
              {!isSignup && !isForgotPassword && <div className="-mt-2 text-right"><button type="button" onClick={() => switchMode("forgot-password")} className="text-sm font-semibold text-[#a04420] hover:underline">Forgot password?</button></div>}
              <button type="submit" disabled={isSubmitting} className="flex h-12 w-full items-center justify-center rounded-xl bg-[#ff6b35] px-5 text-sm font-semibold text-white shadow-lg shadow-orange-100 transition hover:bg-[#e95a27] focus:outline-none focus:ring-4 focus:ring-orange-200 disabled:cursor-not-allowed disabled:opacity-60">
                {isSubmitting ? <LoadingSpinner label={isSignup ? "Creating account..." : isForgotPassword ? "Sending reset link..." : "Logging in..."} /> : isSignup ? "Create my account" : isForgotPassword ? "Send reset link" : "Log in to BandManager"}
              </button>
            </form>
            {message && <p className={`mt-5 rounded-xl px-4 py-3 text-sm leading-5 ${isError ? "bg-[#fff4ed] text-[#a04420]" : "bg-[#eefbf4] text-[#24734b]"}`} role="status">{message}</p>}
          </>
        )}
      </div>
      <p className="mt-6 text-center text-xs leading-5 text-[#69727d]">By continuing, you agree to use BandManager to make great music together.</p>
    </section>
  );
}
