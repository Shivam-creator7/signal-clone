import { useCallback, useEffect, useRef, useState } from "react";
import { useWebSocket } from "./useWebSocket";
export function useTyping(id: string) {
  const { send, subscribe } = useWebSocket();
  const [typingUsers, setUsers] = useState<string[]>([]);
  const last = useRef(0);
  const idle = useRef<number>(0);
  const stop = useCallback(() => {
    clearTimeout(idle.current);
    if (last.current) send("typing.stop", { conversation_id: id });
    last.current = 0;
  }, [send, id]);
  useEffect(() => {
    const timers = new Map<string, number>();
    const unsub = subscribe((e) => {
      if (e.event !== "typing.update" || e.data.conversation_id !== id) return;
      const uid = e.data.user_id;
      const remove = () => setUsers((old) => old.filter((u) => u !== uid));
      clearTimeout(timers.get(uid));
      if (e.data.is_typing) {
        setUsers((old) => [...old.filter((u) => u !== uid), uid]);
        timers.set(uid, window.setTimeout(remove, 5000));
      } else remove();
    });
    return () => {
      stop();
      unsub();
      timers.forEach((timer) => clearTimeout(timer));
    };
  }, [id, subscribe, stop]);
  function onInput(text: string) {
    if (!text.trim()) return stop();
    if (Date.now() - last.current >= 2050) {
      send("typing.start", { conversation_id: id });
      last.current = Date.now();
    }
    clearTimeout(idle.current);
    idle.current = window.setTimeout(stop, 2600);
  }
  return { typingUsers, onInput, stop };
}
