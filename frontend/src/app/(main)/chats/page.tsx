"use client";
import { useWorkspace } from "@/components/layout/AppShell";
import { ConversationSidebar } from "@/components/layout/ConversationSidebar";
import { ChatPane, EmptyChatState } from "@/components/layout/ChatPane";
import { ChatSearchProvider, useChatSearch } from "@/hooks/useChatSearch";
export default function Chats() {
  return (
    <ChatSearchProvider>
      <Workspace />
    </ChatSearchProvider>
  );
}
function Workspace() {
  const search = useChatSearch();
  const { selected, panel } = useWorkspace();
  return (
    <div
      className={
        "split " +
        (selected &&
        panel !== "chat" &&
        panel !== "group" &&
        !search.mobileSearch
          ? "selected"
          : "")
      }
    >
      <ConversationSidebar />
      {selected ? (
        <ChatPane
          key={selected.id + (selected.left_at || "")}
          chat={selected}
        />
      ) : (
        <EmptyChatState />
      )}
    </div>
  );
}
