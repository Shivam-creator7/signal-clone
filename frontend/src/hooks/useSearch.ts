import { useEffect, useState } from "react";
import { reason } from "@/services/api";

// Cancel obsolete searches when the query or dialog changes.
export function useSearch<T>(
  query: string,
  load: (text: string, signal: AbortSignal) => Promise<{ items: T[] }>,
) {
  const [result, set] = useState<{ q: string; items: T[]; error: string }>({
    q: "",
    items: [],
    error: "",
  });
  const q = query.trim();
  useEffect(() => {
    if (!q) return;
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      try {
        const response = await load(q, controller.signal);
        if (!controller.signal.aborted)
          set({ q, items: response.items, error: "" });
      } catch (e) {
        if (!controller.signal.aborted) set({ q, items: [], error: reason(e) });
      }
    }, 180);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [q, load]);
  return q && result.q === q
    ? { ...result, loading: false }
    : { items: [], error: "", loading: !!q };
}
