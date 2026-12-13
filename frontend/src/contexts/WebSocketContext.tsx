"use client";
import {
  createContext,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import type { Listener } from "@/types/websocket";
import { openSocket } from "@/services/websocket";

type SocketState = {
  connected: boolean;
  subscribe: (listener: Listener) => () => void;
  send: (event: string, data: object) => void;
  revision: number;
};
export const WebSocketContext = createContext<SocketState | null>(null);
export function WebSocketProvider({ children }: { children: ReactNode }) {
  const [connected, setConnected] = useState(false);
  const [revision, setRevision] = useState(0);
  const listeners = useRef(new Set<Listener>());
  const socket = useRef<ReturnType<typeof openSocket> | null>(null);
  const subscribe = useCallback((listener: Listener) => {
    listeners.current.add(listener);
    return () => {
      listeners.current.delete(listener);
    };
  }, []);
  const send = useCallback(
    (event: string, data: object) => socket.current?.send(event, data),
    [],
  );
  useEffect(() => {
    const recover = () => setRevision((n) => n + 1);
    const connection = openSocket((e) => {
      if (e.event === "ready") recover();
      listeners.current.forEach((cb) => cb(e));
    }, setConnected);
    socket.current = connection;
    const timer = setInterval(recover, 30000);
    const onVisible = () => {
      if (document.visibilityState === "visible") recover();
    };
    window.addEventListener("focus", recover);
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      connection.close();
      clearInterval(timer);
      window.removeEventListener("focus", recover);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, []);
  const value = useMemo(
    () => ({ connected, subscribe, send, revision }),
    [connected, subscribe, send, revision],
  );
  return (
    <WebSocketContext.Provider value={value}>
      {children}
    </WebSocketContext.Provider>
  );
}
