import { useContext } from "react";
import { WebSocketContext } from "@/contexts/WebSocketContext";
export function useWebSocket() {
  const state = useContext(WebSocketContext);
  if (!state) throw Error("Socket provider missing");
  return state;
}
