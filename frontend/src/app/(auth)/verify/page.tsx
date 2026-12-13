"use client";
import { useState } from "react";
import Link from "next/link";
import { login, register, verifyOtp } from "@/services/authApi";
import { reason } from "@/services/api";
import { useAuth } from "@/hooks/useAuth";
import { useToast } from "@/hooks/useToast";
import { ErrorState } from "@/components/shared/States";

export default function Verification() {
  const [challenge, setChallenge] = useState<{
    id: string;
    phone: string;
    signup: boolean;
  } | null>(() => JSON.parse(sessionStorage.getItem("challenge") || "null"));
  const [otp, setOtp] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const { setUser } = useAuth();
  const toast = useToast();
  async function submit(resend = false) {
    if (!challenge) return;
    setError("");
    setBusy(true);
    try {
      if (resend) {
        const next = await (challenge.signup ? register : login)(
          challenge.phone,
        );
        const updated = { ...challenge, id: next.challenge_id };
        sessionStorage.setItem("challenge", JSON.stringify(updated));
        setChallenge(updated);
        setOtp("");
        toast("New demo code ready");
      } else {
        const user = await verifyOtp(challenge.id, otp);
        sessionStorage.removeItem("challenge");
        setUser(user);
      }
    } catch (e) {
      setError(reason(e));
    } finally {
      setBusy(false);
    }
  }
  return (
    <>
      <h1>Verify your number</h1>
      {challenge ? (
        <>
          <p className="subtitle">
            {challenge.phone} · No SMS will be sent.
            <br />
            Use demo code{" "}
            <strong>{process.env.NEXT_PUBLIC_DEMO_OTP || "123456"}</strong>
          </p>
          <form
            className="stack"
            onSubmit={(e) => {
              e.preventDefault();
              void submit();
            }}
          >
            <input
              aria-label="Verification code"
              className="otp"
              autoFocus
              inputMode="numeric"
              autoComplete="one-time-code"
              placeholder="000000"
              value={otp}
              maxLength={6}
              onChange={(e) => setOtp(e.target.value.replace(/\D/g, ""))}
            />
            <ErrorState message={error} />
            <button className="primary" disabled={busy || otp.length !== 6}>
              Verify
            </button>
          </form>
          <button
            className="link w-full mt-4"
            onClick={() => submit(true)}
            disabled={busy}
          >
            Request another code
          </button>
        </>
      ) : (
        <p className="subtitle">Start a new verification request.</p>
      )}
      <Link
        className="link block text-center mt-4"
        href={challenge?.signup ? "/register" : "/login"}
      >
        Change number
      </Link>
    </>
  );
}
