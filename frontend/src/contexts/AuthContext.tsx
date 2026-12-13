"use client";
import { createContext, useEffect, useState, type ReactNode } from "react";
import { usePathname, useRouter } from "next/navigation";
import type { Profile } from "@/types/user";
import { refreshSession } from "@/services/authApi";
import { reason } from "@/services/api";
import { LoadingState, ErrorState } from "@/components/shared/States";

export const AuthContext = createContext<{
  user: Profile | null;
  setUser: (user: Profile | null) => void;
} | null>(null);
export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<Profile | null>(null);
  const [ready, setReady] = useState(false);
  const [error, setError] = useState("");
  const [retry, setRetry] = useState(0);
  const path = usePathname();
  const router = useRouter();
  useEffect(() => {
    const saved = localStorage.getItem("signal_theme");
    const resolved =
      saved === "light"
        ? "light"
        : saved === "system" &&
            window.matchMedia("(prefers-color-scheme: light)").matches
          ? "light"
          : "dark";
    document.documentElement.dataset.theme = resolved;
    let live = true;
    function signedOut() {
      setUser(null);
    }
    window.addEventListener("signed-out", signedOut);
    refreshSession()
      .then((s) => {
        if (live) setUser(s.user);
      })
      .catch((e) => {
        if (live && e.status !== 401) setError(reason(e));
      })
      .finally(() => {
        if (live) setReady(true);
      });
    return () => {
      live = false;
      window.removeEventListener("signed-out", signedOut);
    };
  }, [retry]);
  const auth = ["/login", "/register", "/verify"].includes(path);
  let redirect: string | null = null;
  if (ready && !error) {
    if (!user) {
      if (!auth) redirect = "/login";
    } else if (!user.profile_complete) {
      if (path !== "/profile-setup") redirect = "/profile-setup";
    } else if (auth || path === "/" || path === "/profile-setup") {
      redirect = "/chats";
    }
  }
  useEffect(() => {
    if (redirect) {
      const token = new URLSearchParams(location.search).get("join");
      if (token && location.pathname === "/chats")
        sessionStorage.setItem("pendingGroup", token);
      router.replace(redirect);
    }
  }, [router, redirect]);
  if (error)
    return (
      <main className="center">
        <ErrorState
          message={error}
          retry={() => {
            setError("");
            setReady(false);
            setRetry((n) => n + 1);
          }}
        />
      </main>
    );
  if (!ready || redirect)
    return (
      <main className="center">
        <LoadingState />
      </main>
    );
  return (
    <AuthContext.Provider value={{ user, setUser }}>
      {children}
    </AuthContext.Provider>
  );
}
