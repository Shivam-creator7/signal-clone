import { useEffect, useState } from "react";
import { useWebSocket } from "./useWebSocket";
type Presence = { online: boolean; last_seen_at: string | null };
export function usePresence() {
  const { subscribe } = useWebSocket();
  const [presenceByUser, set] = useState<Record<string, Presence>>({});
  useEffect(
    () =>
      subscribe((e) => {
        if (e.event === "presence.update")
          set((old) => ({ ...old, [e.data.user_id]: e.data }));
      }),
    [subscribe],
  );
  return { presenceByUser };
}
