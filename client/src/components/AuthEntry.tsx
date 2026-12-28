import { Button } from "@/components/ui/button";
import { TURNSTILE_ENABLED, TurnstileField } from "@/components/TurnstileField";
import { Input } from "@/components/ui/input";
import {
  InputOTP,
  InputOTPGroup,
  InputOTPSlot,
} from "@/components/ui/input-otp";
import { Label } from "@/components/ui/label";
import { usePreviewMode } from "@/contexts/PreviewContext";
import {
  getPasswordCriteria,
  isValidEmail,
  isValidInternationalPhone,
  isValidOtp,
  isValidPassword,
  PASSWORD_POLICY_MESSAGE,
} from "@/lib/authValidation";
import { trpc } from "@/lib/trpc";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import {
  AlertCircle,
  Check,
  Eye,
  EyeOff,
  Pause,
  Play,
  RotateCcw,
} from "lucide-react";
import React, { FormEvent, useEffect, useRef, useState } from "react";
import { toast } from "sonner";

type AuthMode = "email" | "phone";

const OAUTH_ERROR_LABELS: Record<string, string> = {
  google_not_configured:
    "Google Sign-In needs GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET set on the server.",
  google_state_mismatch: "Google sign-in session expired. Try again.",
  database_unavailable:
    "Database connection failed during sign-in. Verify DATABASE_URL is reachable.",
};

function GoogleMark() {
  return (
    <svg viewBox="0 0 24 24" className="h-4 w-4 shrink-0" aria-hidden="true">
      <path
        fill="#EA4335"
        d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
      />
      <path
        fill="#4285F4"
        d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
      />
      <path
        fill="#FBBC05"
        d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l3.66-2.84z"
      />
      <path
        fill="#34A853"
        d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
      />
    </svg>
  );
}

type AuthEntryProps = {
  variant?: "page" | "modal";
  onSuccess?: () => void;
  onDismiss?: () => void;
  onBrowseExercises?: () => void;
};

export default function AuthEntry({
  variant = "page",
  onSuccess,
  onDismiss,
  onBrowseExercises,
}: AuthEntryProps = {}) {
  const reduceMotion = useReducedMotion();
  const { enterPreview } = usePreviewMode();
  const utils = trpc.useUtils();
  const [mode, setMode] = useState<AuthMode>("email");
  const [isSignup, setIsSignup] = useState(false);
  const [isForgotPassword, setIsForgotPassword] = useState(false);
  const [resetRequested, setResetRequested] = useState(false);
  const [resetCode, setResetCode] = useState("");
  const [resetNewPassword, setResetNewPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [emailVerifyPending, setEmailVerifyPending] = useState(false);
  const [emailCode, setEmailCode] = useState("");
  const [emailResendSeconds, setEmailResendSeconds] = useState(0);
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [phone, setPhone] = useState("");
  const [otp, setOtp] = useState("");
  const [otpRequested, setOtpRequested] = useState(false);
  const [phoneResendSeconds, setPhoneResendSeconds] = useState(0);
  const [phoneRetryReady, setPhoneRetryReady] = useState(false);
  const [dbOfflineReason, setDbOfflineReason] = useState<string | null>(null);
  const [googleReady, setGoogleReady] = useState(false);
  const [signupToken, setSignupToken] = useState("");
  const [signupResetKey, setSignupResetKey] = useState(0);
  const [resetReqToken, setResetReqToken] = useState("");
  const [resetReqResetKey, setResetReqResetKey] = useState(0);
  const [resetConfirmToken, setResetConfirmToken] = useState("");
  const [resetConfirmResetKey, setResetConfirmResetKey] = useState(0);
  const [resendToken, setResendToken] = useState("");
  const [resendResetKey, setResendResetKey] = useState(0);
  const [phoneOtpToken, setPhoneOtpToken] = useState("");
  const [phoneOtpResetKey, setPhoneOtpResetKey] = useState(0);

  const emailSignUp = trpc.auth.email.signUp.useMutation();
  const emailSignIn = trpc.auth.email.signIn.useMutation();
  const emailVerify = trpc.auth.email.verify.useMutation();
  const emailResendVerification = (
    trpc.auth.email as any
  ).resendVerification?.useMutation?.() ?? {
    mutateAsync: async () => {},
    isPending: false,
  };
  const passwordResetRequest = (
    trpc.auth.email as any
  ).requestPasswordReset?.useMutation?.() ?? {
    mutateAsync: async () => {},
    isPending: false,
  };
  const passwordResetConfirm = (
    trpc.auth.email as any
  ).resetPassword?.useMutation?.() ?? {
    mutateAsync: async () => {},
    isPending: false,
  };
  const phoneRequestOtp = trpc.auth.phone.requestOtp.useMutation();
  const phoneVerifyOtp = trpc.auth.phone.verifyOtp.useMutation();

  const isSubmitting =
    emailSignUp.isPending ||
    emailSignIn.isPending ||
    emailVerify.isPending ||
    emailResendVerification.isPending ||
    passwordResetRequest.isPending ||
    passwordResetConfirm.isPending ||
    phoneRequestOtp.isPending ||
    phoneVerifyOtp.isPending;

  useEffect(() => {
    if (typeof window === "undefined") return;
    const params = new URLSearchParams(window.location.search);
    const authError = params.get("auth_error");
    if (authError && OAUTH_ERROR_LABELS[authError]) {
      toast.error(OAUTH_ERROR_LABELS[authError]);
      params.delete("auth_error");
      const nextSearch = params.toString();
      window.history.replaceState(
        null,
        "",
        nextSearch
          ? `${window.location.pathname}?${nextSearch}`
          : window.location.pathname
      );
    }

    if (typeof window.fetch !== "function") return;
    let active = true;
    window
      .fetch("/api/health", { credentials: "same-origin" })
      .then(res => (res.ok || res.status === 503 ? res.json() : null))
      .then(payload => {
        if (!active || !payload) return;
        if (payload.auth) {
          setGoogleReady(Boolean(payload.auth.google));
        }
        if (payload.database) {
          if (!payload.database.configured) {
            setDbOfflineReason(
              "DATABASE_URL is not configured. Paste your Neon postgresql:// pooled connection string (from Neon → Connect, not the Data API URL) into .env and Vercel."
            );
          } else if (payload.database.connected === false) {
            setDbOfflineReason(
              "Database host is unreachable. In .env and Vercel, replace DATABASE_URL with your Neon postgresql:// pooled connection string (not the https://.../rest/v1 Data API URL) and run migrations."
            );
          } else {
            setDbOfflineReason(null);
          }
        }
      })
      .catch(() => {
        // Ignore offline health errors
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (phoneResendSeconds <= 0) return;
    const timer = window.setInterval(() => {
      setPhoneResendSeconds(seconds => Math.max(0, seconds - 1));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [phoneResendSeconds]);

  useEffect(() => {
    if (emailResendSeconds <= 0) return;
    const timer = window.setInterval(() => {
      setEmailResendSeconds(seconds => Math.max(0, seconds - 1));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [emailResendSeconds]);

  const startGoogleLogin = () => {
    if (!googleReady) {
      toast.info(OAUTH_ERROR_LABELS.google_not_configured);
      return;
    }
    window.location.href = "/api/auth/google";
  };

  const submitEmail = async (event: FormEvent) => {
    event.preventDefault();
    if (isSignup && fullName.trim().length < 2) {
      toast.error("Enter your full name.");
      return;
    }
    if (!isValidEmail(email)) {
      toast.error("Enter a valid email address.");
      return;
    }
    if (isSignup ? !isValidPassword(password) : password.length === 0) {
      toast.error(isSignup ? PASSWORD_POLICY_MESSAGE : "Enter your password.");
      return;
    }

    try {
      if (isSignup) {
        if (TURNSTILE_ENABLED && !signupToken) {
          toast.error("Complete the verification check before creating your account.");
          return;
        }
        const result = await emailSignUp.mutateAsync({
          fullName: fullName.trim(),
          email: email.trim().toLowerCase(),
          password,
          ...(signupToken ? { turnstileToken: signupToken } : {}),
        });
        if (result.signedIn) {
          await utils.auth.me.invalidate();
          toast.success("Account created and signed in.");
          onSuccess?.();
        } else {
          setEmailVerifyPending(true);
          setEmailResendSeconds(60);
          toast.success(
            "Verification OTP sent to your email. Enter the 6-digit code to finish."
          );
        }
      } else {
        await emailSignIn.mutateAsync({
          email: email.trim().toLowerCase(),
          password,
        });
        await utils.auth.me.invalidate();
        toast.success("Signed in.");
        onSuccess?.();
      }
    } catch (error: any) {
      toast.error(error?.message ?? "Authentication failed. Try again.");
    } finally {
      if (isSignup) setSignupResetKey(k => k + 1);
    }
  };

  const resendEmailOtp = async () => {
    if (!isValidEmail(email)) {
      toast.error("Enter a valid email address.");
      return;
    }
    if (TURNSTILE_ENABLED && !resendToken) {
      toast.error("Complete the verification check before resending the OTP.");
      return;
    }
    try {
      await emailResendVerification.mutateAsync({
        email: email.trim().toLowerCase(),
        ...(resendToken ? { turnstileToken: resendToken } : {}),
      });
      setEmailResendSeconds(60);
      toast.success("A new 6-digit verification code was sent to your email.");
    } catch (error: any) {
      toast.error(error?.message ?? "Could not resend verification code.");
    } finally {
      setResendResetKey(k => k + 1);
    }
  };

  const verifyEmail = async (event: FormEvent) => {
    event.preventDefault();
    if (!isValidOtp(emailCode)) {
      toast.error("Enter the 6-digit verification code.");
      return;
    }
    try {
      await emailVerify.mutateAsync({
        email: email.trim().toLowerCase(),
        code: emailCode,
      });
      await utils.auth.me.invalidate();
      toast.success("Email verified! A confirmation email has been sent.");
      onSuccess?.();
    } catch (error: any) {
      toast.error(error?.message ?? "Verification failed. Try again.");
    }
  };

  const submitResetRequest = async (event: FormEvent) => {
    event.preventDefault();
    if (!isValidEmail(email)) {
      toast.error("Enter a valid email address.");
      return;
    }
    if (TURNSTILE_ENABLED && !resetReqToken) {
      toast.error("Complete the verification check before requesting a reset code.");
      return;
    }
    try {
      await passwordResetRequest.mutateAsync({
        email: email.trim().toLowerCase(),
        ...(resetReqToken ? { turnstileToken: resetReqToken } : {}),
      });
      setResetRequested(true);
      toast.success("If the email exists, a 6-digit reset code was sent.");
    } catch (error: any) {
      toast.error(error?.message ?? "Could not send reset code.");
    } finally {
      setResetReqResetKey(k => k + 1);
    }
  };

  const submitResetConfirm = async (event: FormEvent) => {
    event.preventDefault();
    if (!isValidOtp(resetCode)) {
      toast.error("Enter the 6-digit reset code.");
      return;
    }
    if (!isValidPassword(resetNewPassword)) {
      toast.error(PASSWORD_POLICY_MESSAGE);
      return;
    }
    if (TURNSTILE_ENABLED && !resetConfirmToken) {
      toast.error("Complete the verification check before updating your password.");
      return;
    }
    try {
      await passwordResetConfirm.mutateAsync({
        email: email.trim().toLowerCase(),
        code: resetCode,
        password: resetNewPassword,
        ...(resetConfirmToken ? { turnstileToken: resetConfirmToken } : {}),
      });
      setIsForgotPassword(false);
      setResetRequested(false);
      setResetCode("");
      setResetNewPassword("");
      toast.success("Password updated. Sign in with your new password.");
    } catch (error: any) {
      toast.error(error?.message ?? "Password reset failed. Try again.");
    } finally {
      setResetConfirmResetKey(k => k + 1);
    }
  };

  const requestOtp = async (event: FormEvent) => {
    event.preventDefault();
    if (!isValidInternationalPhone(phone)) {
      toast.error(
        "Use an international phone format, for example +14155552671."
      );
      return;
    }
    if (TURNSTILE_ENABLED && !phoneOtpToken) {
      toast.error("Complete the verification check before sending an SMS code.");
      return;
    }
    try {
      await phoneRequestOtp.mutateAsync({
        phone: phone.trim(),
        ...(phoneOtpToken ? { turnstileToken: phoneOtpToken } : {}),
      });
      setOtpRequested(true);
      setPhoneResendSeconds(60);
      setPhoneRetryReady(false);
      toast.success("Verification code sent to your phone.");
    } catch (error: any) {
      setPhoneRetryReady(true);
      toast.error(error?.message ?? "We could not send the code. Try again.");
    } finally {
      setPhoneOtpResetKey(k => k + 1);
    }
  };

  const verifyOtp = async (event: FormEvent) => {
    event.preventDefault();
    if (!isValidOtp(otp)) {
      toast.error("Enter the 6-digit verification code.");
      return;
    }
    try {
      await phoneVerifyOtp.mutateAsync({
        phone: phone.trim(),
        code: otp,
      });
      await utils.auth.me.invalidate();
      toast.success("Phone verified.");
      onSuccess?.();
    } catch (error: any) {
      toast.error(error?.message ?? "Verification failed. Try again.");
    }
  };

  const switchMode = (nextSignup: boolean) => {
    setIsSignup(nextSignup);
    setIsForgotPassword(false);
    setResetRequested(false);
    setMode("email");
    setEmailVerifyPending(false);
    setEmailCode("");
    setEmailResendSeconds(0);
    setOtpRequested(false);
    setOtp("");
    setPhoneResendSeconds(0);
    setPhoneRetryReady(false);
  };

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const [videoPaused, setVideoPaused] = useState(false);

  const toggleShowcaseVideo = () => {
    const el = videoRef.current;
    if (!el) return;
    if (el.paused) {
      void el.play();
      setVideoPaused(false);
    } else {
      el.pause();
      setVideoPaused(true);
    }
  };

  const replayShowcaseVideo = () => {
    const el = videoRef.current;
    if (!el) return;
    el.currentTime = 0;
    void el.play();
    setVideoPaused(false);
  };

  return (
    <div
      className={
        variant === "modal"
          ? "w-full text-[#f4f4f5]"
          : "auth-scene grid min-h-screen w-full grid-cols-1 bg-[#0b0c0e] text-[#f4f4f5] lg:grid-cols-[1.22fr_0.78fr]"
      }
    >
      {variant !== "modal" ? (
        <section
          aria-label="KINETIQ training showcase"
          className="relative flex flex-col justify-center overflow-hidden border-b border-white/[0.08] bg-[#0b0c0e] px-5 py-8 text-[#f4f4f5] sm:px-8 sm:py-10 lg:border-r lg:border-b-0 lg:px-10 lg:py-12 xl:px-14"
        >
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_22%_18%,rgba(180,241,53,0.08),transparent_48%),linear-gradient(180deg,#0b0c0e_0%,#111215_100%)]"
          />

          <motion.div
            className="relative z-10 mx-auto w-full max-w-2xl space-y-6"
            initial={reduceMotion ? undefined : { opacity: 0, y: 10 }}
            animate={reduceMotion ? undefined : { opacity: 1, y: 0 }}
            transition={{ duration: 0.32, ease: [0.22, 1, 0.36, 1] }}
          >
            <div className="max-w-xl space-y-3.5">
              <h1 className="font-display text-4xl leading-[0.98] font-bold tracking-[-0.01em] uppercase text-white sm:text-5xl">
                Train with deliberate progression on every set
              </h1>
              <p className="max-w-lg text-sm leading-5 text-[#a1a1aa] sm:text-base sm:leading-6">
                Strength and core sessions adapted to your sleep, recovery
                score, and available gear—backed by interval timers, rapid set
                logging, and offline basement sync.
              </p>
            </div>

            <div className="group relative aspect-video w-full overflow-hidden rounded-[22px] border border-white/12 bg-[#0b0c0e] shadow-[0_24px_60px_rgba(0,0,0,0.58),inset_0_1px_0_rgba(255,255,255,0.08)]">
              <video
                ref={videoRef}
                src="/videos/kinetiq-showcase.mp4"
                poster="/images/showcase-poster.jpg"
                autoPlay={!reduceMotion}
                muted
                loop
                playsInline
                preload="metadata"
                aria-label="KINETIQ intense strength training showcase and brand reveal"
                className="h-full w-full object-cover"
              />
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 rounded-[22px] ring-1 ring-inset ring-[#b4f135]/15"
              />
              <div className="absolute right-3 bottom-3 flex items-center gap-1.5 opacity-80 transition-opacity group-hover:opacity-100">
                <button
                  type="button"
                  onClick={replayShowcaseVideo}
                  aria-label="Replay showcase video"
                  className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-white/15 bg-[#0b0c0e]/75 text-[#f4f4f5] backdrop-blur-md transition-colors hover:border-[#b4f135]/60 hover:text-[#b4f135]"
                >
                  <RotateCcw className="h-3.5 w-3.5" strokeWidth={1.75} />
                </button>
                <button
                  type="button"
                  onClick={toggleShowcaseVideo}
                  aria-label={
                    videoPaused ? "Play showcase video" : "Pause showcase video"
                  }
                  className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-white/15 bg-[#0b0c0e]/75 text-[#f4f4f5] backdrop-blur-md transition-colors hover:border-[#b4f135]/60 hover:text-[#b4f135]"
                >
                  {videoPaused ? (
                    <Play className="h-3.5 w-3.5 fill-current" />
                  ) : (
                    <Pause className="h-3.5 w-3.5" />
                  )}
                </button>
              </div>
            </div>
          </motion.div>
        </section>
      ) : null}

      {/* Right / Bottom Auth Form Surface */}
      <section
        className={
          variant === "modal"
            ? "w-full"
            : "flex items-center justify-center bg-[#111215] px-4 py-8 sm:px-6 lg:px-10"
        }
      >
        <motion.div
          className={
            variant === "modal"
              ? "w-full"
              : "w-full max-w-[400px] rounded-[22px] border border-white/[0.08] bg-[#17191e] p-6 shadow-[inset_0_1px_0_rgba(255,255,255,0.06)] sm:p-7"
          }
          initial={reduceMotion ? undefined : { opacity: 0, y: 8 }}
          animate={reduceMotion ? undefined : { opacity: 1, y: 0 }}
          transition={{ duration: 0.28, delay: 0.04, ease: [0.22, 1, 0.36, 1] }}
        >
          {dbOfflineReason ? (
            <div
              role="alert"
              className="mb-5 flex gap-2.5 rounded-xl border border-amber-500/30 bg-amber-950/50 p-3.5 text-xs leading-5 text-amber-200"
            >
              <AlertCircle
                className="mt-0.5 h-4 w-4 shrink-0 text-amber-300"
                strokeWidth={1.75}
              />
              <span>{dbOfflineReason}</span>
            </div>
          ) : null}

          <div className="mb-5 space-y-1.5">
            {isSignup ? (
              <p className="text-xs font-medium text-[#b4f135]">New athlete</p>
            ) : null}
            <h2 className="text-2xl font-semibold tracking-[-0.02em] text-[#f4f4f5]">
              {isForgotPassword
                ? "Reset your password"
                : isSignup
                  ? "Create your account"
                  : "Sign in to your workspace"}
            </h2>
            <p className="text-sm leading-5 text-[#a1a1aa]">
              {isForgotPassword
                ? "Request a 6-digit password reset code by email"
                : isSignup
                  ? "Start with Google or verify your email with a 6-digit OTP"
                  : variant === "modal"
                    ? "Sign in with Google or your email"
                    : "Sign in with Google, email, or a phone verification code"}
            </p>
          </div>

          {!isForgotPassword ? (
            <div className="mb-5 space-y-3">
              <button
                type="button"
                aria-label="Continue with Google"
                onClick={startGoogleLogin}
                className="inline-flex h-10 w-full items-center justify-center gap-2 rounded-xl border border-white/12 bg-[#1f2229] px-3 text-sm font-medium text-[#f4f4f5] transition-colors hover:bg-[#272b34] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#b4f135]/40"
              >
                <GoogleMark />
                <span>Continue with Google</span>
              </button>
              <div className="relative flex items-center py-0.5">
                <div className="w-full border-t border-white/[0.08]" />
                <span className="shrink-0 bg-[#17191e] px-2.5 text-xs text-[#a1a1aa]">
                  or
                </span>
                <div className="w-full border-t border-white/[0.08]" />
              </div>
            </div>
          ) : null}

          {!isForgotPassword && variant !== "modal" ? (
            <div className="mb-5 grid grid-cols-2 gap-1 rounded-full border border-white/[0.08] bg-[#111215] p-1">
              {(["email", "phone"] as const).map(item => (
                <button
                  key={item}
                  type="button"
                  onClick={() => setMode(item)}
                  className={`h-8 rounded-full px-3 text-sm font-medium outline-none transition-colors focus-visible:ring-2 focus-visible:ring-[#b4f135]/40 ${
                    mode === item
                      ? "bg-[#23262e] text-[#f4f4f5] shadow-[inset_0_1px_0_rgba(255,255,255,0.1)]"
                      : "text-[#a1a1aa] hover:text-[#f4f4f5]"
                  }`}
                >
                  {item === "email" ? "Email" : "Phone + OTP"}
                </button>
              ))}
            </div>
          ) : null}

          <AnimatePresence mode="wait" initial={false}>
            {isForgotPassword ? (
              <motion.div
                key="forgot"
                className="space-y-4"
                initial={reduceMotion ? undefined : { opacity: 0, y: 6 }}
                animate={reduceMotion ? undefined : { opacity: 1, y: 0 }}
                exit={reduceMotion ? undefined : { opacity: 0, y: -6 }}
                transition={{ duration: 0.16, ease: [0.22, 1, 0.36, 1] }}
              >
                <form onSubmit={submitResetRequest} className="space-y-4">
                  <Field label="Email address" htmlFor="auth-reset-email">
                    <Input
                      id="auth-reset-email"
                      type="email"
                      autoComplete="email"
                      value={email}
                      onChange={event => setEmail(event.target.value)}
                      placeholder="you@example.com"
                      className="auth-input h-10 rounded-xl"
                    />
                  </Field>
                  <TurnstileField
                    action="reset_request"
                    resetKey={resetReqResetKey}
                    onToken={setResetReqToken}
                  />
                  <Button
                    type="submit"
                    disabled={isSubmitting}
                    size="lg"
                    className="h-11 w-full rounded-full bg-[#b4f135] font-semibold text-[#0b0c0e] hover:bg-[#c6f754]"
                  >
                    {resetRequested ? "Resend reset code" : "Send reset code"}
                  </Button>
                </form>

                {resetRequested ? (
                  <form
                    onSubmit={submitResetConfirm}
                    className="space-y-4 border-t border-white/[0.08] pt-4"
                  >
                    <Field label="6-digit reset code" htmlFor="auth-reset-code">
                      <Input
                        id="auth-reset-code"
                        type="text"
                        inputMode="numeric"
                        maxLength={6}
                        value={resetCode}
                        onChange={event =>
                          setResetCode(
                            event.target.value.replace(/\D/g, "").slice(0, 6)
                          )
                        }
                        placeholder="000000"
                        className="auth-input h-10 rounded-xl font-mono tracking-widest"
                      />
                    </Field>
                    <Field
                      label="New password"
                      htmlFor="auth-reset-new-password"
                    >
                      <Input
                        id="auth-reset-new-password"
                        type="password"
                        autoComplete="new-password"
                        value={resetNewPassword}
                        onChange={event =>
                          setResetNewPassword(event.target.value)
                        }
                        placeholder="8+ chars, A-Z, a-z, 0-9, symbol"
                        className="auth-input h-10 rounded-xl"
                      />
                      <PasswordChecklist password={resetNewPassword} />
                    </Field>
                    <TurnstileField
                      action="reset_confirm"
                      resetKey={resetConfirmResetKey}
                      onToken={setResetConfirmToken}
                    />
                    <Button
                      type="submit"
                      disabled={isSubmitting}
                      variant="ink"
                      size="lg"
                      className="w-full"
                    >
                      Update password
                    </Button>
                  </form>
                ) : null}

                <p className="pt-1 text-center text-sm text-[#a1a1aa]">
                  Remembered your password?{" "}
                  <button
                    type="button"
                    onClick={() => {
                      setIsForgotPassword(false);
                      setResetRequested(false);
                    }}
                    className="font-medium text-[#b4f135] hover:underline"
                  >
                    Back to sign in
                  </button>
                </p>
              </motion.div>
            ) : mode === "email" ? (
              <motion.div
                key="email"
                className="space-y-4"
                initial={reduceMotion ? undefined : { opacity: 0, y: 6 }}
                animate={reduceMotion ? undefined : { opacity: 1, y: 0 }}
                exit={reduceMotion ? undefined : { opacity: 0, y: -6 }}
                transition={{ duration: 0.16, ease: [0.22, 1, 0.36, 1] }}
              >
                <form onSubmit={submitEmail} className="space-y-4">
                  {isSignup ? (
                    <Field label="Full name" htmlFor="auth-full-name">
                      <Input
                        id="auth-full-name"
                        autoComplete="name"
                        value={fullName}
                        onChange={event => setFullName(event.target.value)}
                        placeholder="Your full name"
                        className="auth-input h-10 rounded-xl"
                      />
                    </Field>
                  ) : null}

                  <Field label="Email address" htmlFor="auth-email">
                    <Input
                      id="auth-email"
                      type="email"
                      autoComplete="email"
                      value={email}
                      onChange={event => setEmail(event.target.value)}
                      placeholder="you@example.com"
                      className="auth-input h-10 rounded-xl"
                    />
                  </Field>
                  <Field
                    label="Password"
                    htmlFor="auth-password"
                    action={
                      <button
                        type="button"
                        onClick={() => setShowPassword(visible => !visible)}
                        className="inline-flex items-center gap-1.5 text-xs text-[#a1a1aa] hover:text-[#f4f4f5]"
                        aria-label={
                          showPassword ? "Hide password" : "Show password"
                        }
                      >
                        {showPassword ? (
                          <EyeOff className="h-3.5 w-3.5" strokeWidth={1.5} />
                        ) : (
                          <Eye className="h-3.5 w-3.5" strokeWidth={1.5} />
                        )}
                        {showPassword ? "Hide" : "Show"}
                      </button>
                    }
                  >
                    <Input
                      id="auth-password"
                      type={showPassword ? "text" : "password"}
                      autoComplete={
                        isSignup ? "new-password" : "current-password"
                      }
                      value={password}
                      onChange={event => setPassword(event.target.value)}
                      placeholder={
                        isSignup
                          ? "8+ chars, A-Z, a-z, 0-9, symbol"
                          : "Enter your password"
                      }
                      className="auth-input h-10 rounded-xl"
                    />
                    {isSignup ? (
                      <PasswordChecklist password={password} />
                    ) : null}
                  </Field>
                  {isSignup ? (
                    <TurnstileField
                      action="signup"
                      resetKey={signupResetKey}
                      onToken={setSignupToken}
                    />
                  ) : null}

                  <Button
                    type="submit"
                    disabled={isSubmitting}
                    size="lg"
                    className="h-11 w-full rounded-full bg-[#b4f135] font-semibold text-[#0b0c0e] hover:bg-[#c6f754]"
                  >
                    {isSignup ? "Create account" : "Sign in with email"}
                  </Button>
                </form>

                {!isSignup ? (
                  <div className="text-right">
                    <button
                      type="button"
                      onClick={() => setIsForgotPassword(true)}
                      className="text-xs font-medium text-[#a1a1aa] hover:text-[#f4f4f5]"
                    >
                      Forgot password?
                    </button>
                  </div>
                ) : null}

                {emailVerifyPending ? (
                  <form
                    onSubmit={verifyEmail}
                    className="space-y-4 border-t border-white/[0.08] pt-4"
                  >
                    <p className="text-xs leading-5 text-[#a1a1aa]">
                      Enter the 6-digit OTP sent to{" "}
                      <span className="font-medium text-[#f4f4f5]">
                        {email.trim().toLowerCase()}
                      </span>{" "}
                      to verify your email and finish creating your account.
                    </p>
                    <Field
                      label="6-digit email verification code"
                      htmlFor="auth-email-code"
                    >
                      <InputOTP
                        id="auth-email-code"
                        maxLength={6}
                        inputMode="numeric"
                        value={emailCode}
                        onChange={val =>
                          setEmailCode(val.replace(/\D/g, "").slice(0, 6))
                        }
                        containerClassName="justify-center"
                      >
                        <InputOTPGroup className="gap-2">
                          {[0, 1, 2, 3, 4, 5].map(slot => (
                            <InputOTPSlot
                              key={slot}
                              index={slot}
                              className="h-12 w-11 rounded-xl border border-white/15 bg-[#1f2229] font-mono text-lg font-semibold text-[#f4f4f5] first:rounded-xl last:rounded-xl data-[active=true]:border-[#c6ff38] data-[active=true]:ring-[#c6ff38]/30"
                            />
                          ))}
                        </InputOTPGroup>
                      </InputOTP>
                    </Field>
                    <Button
                      type="submit"
                      disabled={isSubmitting}
                      variant="ink"
                      size="lg"
                      className="w-full"
                    >
                      Verify email
                    </Button>
                    <TurnstileField
                      action="email_resend"
                      resetKey={resendResetKey}
                      onToken={setResendToken}
                    />
                    <button
                      type="button"
                      disabled={isSubmitting || emailResendSeconds > 0}
                      onClick={() => void resendEmailOtp()}
                      className="block w-full text-center text-xs font-medium text-[#a1a1aa] transition-colors hover:text-[#c6ff38] disabled:cursor-not-allowed disabled:opacity-60"
                    >
                      {emailResendSeconds > 0
                        ? `Resend OTP in ${emailResendSeconds}s`
                        : "Resend verification OTP"}
                    </button>
                  </form>
                ) : null}

                <p className="pt-1 text-center text-sm text-[#a1a1aa]">
                  {isSignup ? "Already have an account?" : "New to KINETIQ?"}{" "}
                  <button
                    type="button"
                    onClick={() => switchMode(!isSignup)}
                    className="font-medium text-[#b4f135] hover:underline"
                  >
                    {isSignup ? "Sign in" : "Create an account"}
                  </button>
                </p>
              </motion.div>
            ) : (
              <motion.div
                key="phone"
                className="space-y-4"
                initial={reduceMotion ? undefined : { opacity: 0, y: 6 }}
                animate={reduceMotion ? undefined : { opacity: 1, y: 0 }}
                exit={reduceMotion ? undefined : { opacity: 0, y: -6 }}
                transition={{ duration: 0.16, ease: [0.22, 1, 0.36, 1] }}
              >
                <form onSubmit={requestOtp} className="space-y-4">
                  <Field label="Phone number" htmlFor="auth-phone">
                    <Input
                      id="auth-phone"
                      type="tel"
                      inputMode="tel"
                      autoComplete="tel"
                      value={phone}
                      onChange={event => setPhone(event.target.value)}
                      placeholder="+1 415 555 2671"
                      className="auth-input h-10 rounded-xl"
                    />
                  </Field>
                  <TurnstileField
                    action="phone_otp"
                    resetKey={phoneOtpResetKey}
                    onToken={setPhoneOtpToken}
                  />
                  <Button
                    type="submit"
                    disabled={isSubmitting || phoneResendSeconds > 0}
                    size="lg"
                    className="h-11 w-full rounded-full bg-[#b4f135] font-semibold text-[#0b0c0e] tabular-nums hover:bg-[#c6f754]"
                  >
                    {phoneResendSeconds > 0
                      ? `Try again in ${phoneResendSeconds}s`
                      : phoneRetryReady
                        ? "Try again"
                        : otpRequested
                          ? "Resend code"
                          : "Send verification code"}
                  </Button>
                  <p
                    role="status"
                    aria-live="polite"
                    className="text-center text-xs text-[#a1a1aa]"
                  >
                    {phoneResendSeconds > 0
                      ? "A new code can be requested when the timer ends."
                      : phoneRetryReady
                        ? "The previous attempt did not go through. Check the number and try again."
                        : otpRequested
                          ? "You can request another code now."
                          : "We will send a 6-digit code to your phone."}
                  </p>
                </form>
                {otpRequested ? (
                  <form
                    onSubmit={verifyOtp}
                    className="space-y-4 border-t border-white/[0.08] pt-4"
                  >
                    <Field label="6-digit verification code" htmlFor="auth-otp">
                      <InputOTP
                        id="auth-otp"
                        maxLength={6}
                        inputMode="numeric"
                        autoComplete="one-time-code"
                        value={otp}
                        onChange={val =>
                          setOtp(val.replace(/\D/g, "").slice(0, 6))
                        }
                        containerClassName="justify-center"
                      >
                        <InputOTPGroup className="gap-2">
                          {[0, 1, 2, 3, 4, 5].map(slot => (
                            <InputOTPSlot
                              key={slot}
                              index={slot}
                              className="h-12 w-11 rounded-xl border border-white/15 bg-[#1f2229] font-mono text-lg font-semibold text-[#f4f4f5] first:rounded-xl last:rounded-xl data-[active=true]:border-[#c6ff38] data-[active=true]:ring-[#c6ff38]/30"
                            />
                          ))}
                        </InputOTPGroup>
                      </InputOTP>
                    </Field>
                    <Button
                      type="submit"
                      disabled={isSubmitting}
                      variant="ink"
                      size="lg"
                      className="w-full"
                    >
                      Verify and continue
                    </Button>
                  </form>
                ) : null}
              </motion.div>
            )}
          </AnimatePresence>

          {variant === "modal" ? (
            <div className="mt-4 border-t border-white/[0.08] pt-3">
              <button
                type="button"
                onClick={() => (onDismiss ?? enterPreview)()}
                className="block w-full py-1 text-center text-xs text-[#a1a1aa] hover:text-white"
              >
                Stay on this page as guest
              </button>
            </div>
          ) : null}
        </motion.div>
      </section>
    </div>
  );
}

function PasswordChecklist({ password }: { password: string }) {
  const criteria = getPasswordCriteria(password);
  const items: Array<{ key: keyof typeof criteria; label: string }> = [
    { key: "minLength", label: "8+ chars" },
    { key: "uppercase", label: "1 uppercase (A-Z)" },
    { key: "lowercase", label: "1 lowercase (a-z)" },
    { key: "number", label: "1 number (0-9)" },
    { key: "special", label: "1 special (!@#$)" },
  ];

  return (
    <ul
      aria-label="Password requirements"
      className="grid grid-cols-2 gap-x-2 gap-y-1.5 pt-1 text-[11px]"
    >
      {items.map(item => {
        const met = criteria[item.key];
        return (
          <li
            key={item.key}
            className={`flex items-center gap-1.5 transition-colors ${
              met ? "text-[#c6ff38]" : "text-[#a1a1aa]"
            }`}
          >
            <span
              className={`inline-flex h-3.5 w-3.5 shrink-0 items-center justify-center rounded-full border ${
                met
                  ? "border-[#c6ff38] bg-[#c6ff38]/15"
                  : "border-white/20 bg-transparent"
              }`}
              aria-hidden="true"
            >
              {met ? <Check className="h-2.5 w-2.5" strokeWidth={2.5} /> : null}
            </span>
            <span>{item.label}</span>
          </li>
        );
      })}
    </ul>
  );
}

function Field({
  label,
  htmlFor,
  action,
  children,
}: {
  label: string;
  htmlFor: string;
  action?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between">
        <Label htmlFor={htmlFor} className="text-sm font-medium text-[#f4f4f5]">
          {label}
        </Label>
        {action}
      </div>
      {children}
    </div>
  );
}
