import { createContext, useContext, useState, type ReactNode } from "react";
import { useWorkspace } from "@/components/layout/AppShell";
import type { Message } from "@/types/message";
export type Hit = Pick<
  Message,
  "sequence" | "sender" | "content" | "created_at" | "conversation_id"
>;
function useSearchState() {
  const { selected, select } = useWorkspace();
  const [scope, setScope] = useState("");
  const [query, setQuery] = useState("");
  const [target, setTarget] = useState<Hit>();
  const [mobileSearch, showSearch] = useState(false);
  const scoped = !!scope && scope === selected?.id;
  // Closing or losing a scoped chat must never broaden its query.
  if (scope && !scoped) {
    setScope("");
    setQuery("");
    setTarget(undefined);
    showSearch(false);
  }
  function change(text: string) {
    setQuery(text);
    setTarget(undefined);
  }
  function reset() {
    change("");
    setScope("");
    showSearch(false);
  }
  function toggle() {
    reset();
    if (!scoped && selected) {
      setScope(selected.id);
      showSearch(true);
    }
  }
  function jump(hit: Hit) {
    select(hit.conversation_id);
    setTarget({ ...hit });
    showSearch(false);
  }
  return {
    query,
    change,
    reset,
    toggle,
    scoped,
    scope: scoped ? scope : "",
    mobileSearch: mobileSearch && scoped,
    jump,
    target: target?.conversation_id === selected?.id ? target : undefined,
  };
}
const ChatSearch = createContext<ReturnType<typeof useSearchState> | null>(
  null,
);
export function ChatSearchProvider({ children }: { children: ReactNode }) {
  return (
    <ChatSearch.Provider value={useSearchState()}>
      {children}
    </ChatSearch.Provider>
  );
}
export function useChatSearch() {
  const value = useContext(ChatSearch);
  if (!value) throw Error("Chat search missing");
  return value;
}
