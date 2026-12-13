import { accessToken, refreshSession } from "./api";
import type { Listener, LiveEvent } from "@/types/websocket";

export function openSocket(
  dispatch: Listener,
  change: (connected: boolean) => void,
) {
  let ws: WebSocket | undefined,
    closed = false,
    attempt = 0;
  let ping: number, pong: number, retry: number;
  function send(event: string, data: object = {}) {
    if (ws?.readyState === WebSocket.OPEN)
      ws.send(JSON.stringify({ event, data }));
  }
  function reconnect() {
    clearInterval(ping);
    clearTimeout(pong);
    if (closed) return;
    change(false);
    if (!navigator.onLine) return;
    const delay = Math.min(15000, 1000 * 2 ** attempt++) + Math.random() * 300;
    retry = window.setTimeout(connect, delay);
  }
  async function connect() {
    try {
      const token = await accessToken();
      if (
        closed ||
        !navigator.onLine ||
        (ws && ws.readyState < WebSocket.CLOSING)
      )
        return;
      const url = new URL(
        process.env.NEXT_PUBLIC_WS_URL || "ws://localhost:8011/ws",
      );
      url.searchParams.set("token", token);
      const socket = new WebSocket(url);
      ws = socket;
      socket.onmessage = (frame) => {
        if (closed || ws !== socket) return;
        const event: LiveEvent = JSON.parse(frame.data);
        if (event.event === "ready") {
          attempt = 0;
          change(true);
          ping = window.setInterval(() => {
            send("presence.ping");
            pong = window.setTimeout(() => socket.close(), 10000);
          }, 25000);
        }
        if (event.event === "presence.pong") clearTimeout(pong);
        dispatch(event);
      };
      socket.onclose = async (e) => {
        if (closed || ws !== socket) return;
        change(false);
        if (e.code === 4401 || e.code === 1006)
          await refreshSession().catch(() => undefined);
        if (ws === socket) reconnect();
      };
    } catch {
      reconnect();
    }
  }
  // A browser can go offline without closing the underlying socket.
  function offline() {
    clearTimeout(retry);
    clearInterval(ping);
    clearTimeout(pong);
    const previous = ws;
    ws = undefined;
    previous?.close();
    change(false);
  }
  function online() {
    clearTimeout(retry);
    attempt = 0;
    void connect();
  }
  window.addEventListener("offline", offline);
  window.addEventListener("online", online);
  void connect();
  return {
    send,
    close() {
      closed = true;
      window.removeEventListener("offline", offline);
      window.removeEventListener("online", online);
      clearTimeout(retry);
      clearInterval(ping);
      clearTimeout(pong);
      ws?.close();
    },
  };
}
