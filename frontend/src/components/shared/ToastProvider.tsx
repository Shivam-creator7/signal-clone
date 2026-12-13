"use client";
import {
  createContext,
  useCallback,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
export const ToastContext = createContext<(message: string) => void>(() => {});
export function ToastProvider({ children }: { children: ReactNode }) {
  const [message, set] = useState("");
  const timer = useRef<number>(0);
  const show = useCallback((text: string) => {
    clearTimeout(timer.current);
    set(text);
    timer.current = window.setTimeout(() => set(""), 3500);
  }, []);
  useEffect(() => {
    const stored = localStorage.getItem("theme");
    const resolved =
      stored === "light"
        ? "light"
        : stored === "system" &&
            window.matchMedia("(prefers-color-scheme: light)").matches
          ? "light"
          : "dark";
    document.documentElement.dataset.theme = resolved;
    return () => clearTimeout(timer.current);
  }, []);
  return (
    <ToastContext.Provider value={show}>
      {children}
      <div role="status" className={message ? "toast" : "sr-only"}>
        {message}
      </div>
    </ToastContext.Provider>
  );
}
