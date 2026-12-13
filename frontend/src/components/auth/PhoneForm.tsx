"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { login, register } from "@/services/authApi";
import { reason } from "@/services/api";
import { Icon } from "../shared/Icon";
import { ErrorState } from "../shared/States";

export function PhoneForm({ signup = false }: { signup?: boolean }) {
  const [phone, setPhone] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const router = useRouter();
  async function start(number: string) {
    setError("");
    if (!/^\+[1-9]\d{7,14}$/.test(number.replace(/[ ()-]/g, "")))
      return setError(
        "Enter a phone number with a country code, starting with +.",
      );
    setBusy(true);
    try {
      const challenge = await (signup ? register : login)(number);
      sessionStorage.setItem(
        "challenge",
        JSON.stringify({ id: challenge.challenge_id, phone: number, signup }),
      );
      router.push("/verify");
    } catch (e) {
      setError(reason(e));
      setBusy(false);
    }
  }
  return (
    <>
      <h1>{signup ? "Create your account" : "Welcome to Signal Clone"}</h1>
      <p className="subtitle">
        {signup
          ? "Use a fictional number for this demo."
          : "Sign in with your phone number to continue."}
      </p>
      <form
        className="stack"
        onSubmit={(e) => {
          e.preventDefault();
          void start(phone);
        }}
      >
        <label>
          Phone number
          <span className="field">
            <Icon name="phone" />
            <input
              type="tel"
              autoComplete="tel"
              placeholder="+1 555 000 0001"
              value={phone}
              maxLength={32}
              required
              onChange={(e) => setPhone(e.target.value)}
            />
          </span>
        </label>
        <ErrorState message={error} />
        <button disabled={!phone.trim() || busy} className="primary">
          {busy ? "Please wait…" : "Continue"}
        </button>
      </form>
      <p className="pt-5 text-center muted">
        {signup ? "Already registered?" : "New here?"}{" "}
        <Link className="link" href={signup ? "/login" : "/register"}>
          {signup ? "Sign in" : "Create account"}
        </Link>
      </p>
      {!signup && (
        <div className="demo">
          <span>Try a demo account</span>
          <div className="flex gap-3 mt-3">
            {["Asha", "Ravi"].map((name, i) => (
              <button
                className="secondary grow"
                key={name}
                disabled={busy}
                onClick={() => start("+1555000000" + (i + 1))}
              >
                {name}
                <Icon name="arrow" size={16} />
              </button>
            ))}
          </div>
        </div>
      )}
    </>
  );
}
