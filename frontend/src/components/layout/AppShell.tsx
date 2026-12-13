"use client";
import {
  createContext,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";
import { useRouter } from "next/navigation";
import { useConversations } from "@/hooks/useConversations";
import { useWebSocket } from "@/hooks/useWebSocket";
import { createDirectConversation } from "@/services/conversationApi";
import type { User } from "@/types/user";
import { InviteReceipt } from "../groups/GroupControls";
import { AddContactDialog } from "../contacts/AddContactDialog";
import { Dialog } from "../shared/Dialog";
import { Icon } from "../shared/Icon";
import { NavigationRail } from "./NavigationRail";

type Panel = "chat" | "group" | "add" | "about" | null;
type Workspace = ReturnType<typeof useConversations> & {
  start: (id: string) => Promise<void>;
  panel: Panel;
  receipt: (people: User[]) => void;
  show: (panel: Panel) => void;
};
const WorkspaceContext = createContext<Workspace | null>(null);
export function useWorkspace() {
  const context = useContext(WorkspaceContext);
  if (!context) throw Error("Workspace missing");
  return context;
}
export function AppShell({ children }: { children: ReactNode }) {
  const state = useConversations();
  const { connected } = useWebSocket();
  const [tabsVisible, setTabsVisible] = useState(true);
  const toggleLabel = tabsVisible ? "Hide Tabs" : "Show Tabs";
  const [invited, receipt] = useState<User[]>([]);
  const [panel, show] = useState<Panel>(null);
  const close = () => show(null);
  const router = useRouter();
  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if (!(e.ctrlKey || e.metaKey) || e.altKey) return;
      const key = e.key.toLowerCase();
      if (key === "k") {
        const searchInput = document.querySelector<HTMLInputElement>(
          '#chat-list input[type="search"]',
        );
        if (searchInput) {
          e.preventDefault();
          searchInput.focus();
          searchInput.select();
        }
      } else if (key === "f" && state.selectedId) {
        const btn = document.querySelector<HTMLButtonElement>(
          'button[aria-label="Search messages"]',
        );
        if (btn) {
          e.preventDefault();
          btn.click();
        }
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [state.selectedId]);
  const open: Workspace["open"] = (chat) => {
    state.open(chat);
    router.push("/chats");
  };
  const start = async (id: string) => {
    open(await createDirectConversation(id));
  };
  return (
    <WorkspaceContext.Provider
      value={{ ...state, start, open, show, panel, receipt }}
    >
      <main className="shell">
        {!connected && (
          <div className="banner" role="status">
            Reconnecting…
          </div>
        )}
        <div className="workspace">
          <button
            className="tabs-toggle"
            aria-controls="navigation-tabs"
            aria-expanded={tabsVisible}
            aria-label={toggleLabel}
            onClick={() => setTabsVisible(!tabsVisible)}
          >
            <Icon name="menu" size={24} />
            <span aria-hidden="true">{toggleLabel}</span>
          </button>
          <NavigationRail />
          {children}
        </div>
        {!!invited.length && (
          <InviteReceipt users={invited} close={() => receipt([])} />
        )}
        {panel === "add" && <AddContactDialog close={close} />}
        {panel === "about" && (
          <Dialog title="About Signal Clone" close={close}>
            <p>
              An independent student project for the Scaler full-stack
              assignment. It uses demo verification and stores messages without
              end-to-end encryption.
            </p>
            <p className="mt-3 muted">
              This demo is not affiliated with Signal. Use fictional data only.
            </p>
          </Dialog>
        )}
      </main>
    </WorkspaceContext.Provider>
  );
}
