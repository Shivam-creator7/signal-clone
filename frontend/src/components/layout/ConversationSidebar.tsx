import { useEffect, useRef, useState } from "react";
import {
  deleteConversation,
  getConversations,
  updateConversationState,
  type ConversationStatePatch,
} from "@/services/conversationApi";
import { getContacts } from "@/services/contactApi";
import { useSearch } from "@/hooks/useSearch";
import { reason } from "@/services/api";
import { useToast } from "@/hooks/useToast";
import type { Conversation } from "@/types/conversation";
import { Icon } from "../shared/Icon";
import { useChatSearch } from "@/hooks/useChatSearch";
import { MessageResults } from "../conversations/MessageResults";
import { Avatar } from "../shared/Avatar";
import { Search } from "../shared/Search";
import { ConfirmDialog } from "../shared/Dialog";
import { ErrorState, EmptyState, LoadingState } from "../shared/States";
import { useWorkspace } from "./AppShell";
import { NewConversationDialog } from "../conversations/NewConversationDialog";
import { CreateGroupDialog } from "../groups/CreateGroupDialog";
import { InviteInbox } from "../groups/GroupControls";
import { ConversationList } from "../conversations/ConversationList";
import { ConversationContextMenu } from "../conversations/ConversationContextMenu";
import { ContactList } from "../contacts/ContactList";
import { Menu } from "../shared/Menu";
import Link from "next/link";

function FullScreenAction() {
  const toast = useToast();
  const [full, setFull] = useState(() => !!document.fullscreenElement);
  useEffect(() => {
    const update = () => setFull(!!document.fullscreenElement);
    document.addEventListener("fullscreenchange", update);
    return () => document.removeEventListener("fullscreenchange", update);
  }, []);
  async function toggle() {
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else await document.documentElement.requestFullscreen();
    } catch {
      toast("Full screen is unavailable in this browser.");
    }
  }
  return (
    <button onClick={toggle}>
      {full ? "Exit full screen" : "Full screen"}
    </button>
  );
}

export function ConversationSidebar() {
  const sidebar = useRef<HTMLElement>(null);
  const dragOffset = useRef(0);
  const [width, setWidth] = useState<number>();
  const [actual, setActual] = useState<number>();
  const compact = actual !== undefined && actual < 265;
  useEffect(() => {
    const node = sidebar.current!;
    const observer = new ResizeObserver(() =>
      setActual(window.innerWidth >= 768 ? node.offsetWidth : undefined),
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, []);
  function resize(value: number) {
    const available = sidebar.current!.parentElement!.clientWidth - 360;
    setWidth(Math.max(120, Math.min(475, available, value)));
  }
  const {
    items,
    loading,
    error,
    refresh,
    start,
    show,
    panel,
    selected,
    selectedId,
    select,
  } = useWorkspace();
  const { query, change: set, scoped, scope, reset } = useChatSearch();
  useEffect(() => {
    if (!scoped) return;
    const frame = requestAnimationFrame(() => {
      if (sidebar.current && sidebar.current.offsetWidth < 265)
        setWidth(undefined);
      sidebar.current
        ?.querySelector<HTMLInputElement>(".search input")
        ?.focus();
    });
    return () => cancelAnimationFrame(frame);
  }, [scoped]);
  const [unread, filter] = useState(false);
  const [showArchived, setShowArchived] = useState(false);
  const [menu, setMenu] = useState<{
    chat: Conversation;
    x: number;
    y: number;
  } | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<Conversation | null>(null);
  const [actionBusy, setActionBusy] = useState(false);
  const toast = useToast();
  const searchText = compact ? "" : query;
  const unreadOnly = unread && !scoped;
  const globalText = scoped ? "" : searchText;
  const results = useSearch(globalText, getConversations);
  const people = useSearch(globalText, getContacts);
  const searching = !!searchText.trim();
  const archivedItems = items.filter((c) => c.archived);
  const viewingArchived = showArchived && archivedItems.length > 0;
  const list = (
    searching
      ? items.filter((c) => results.items.some((r) => r.id === c.id))
      : items.filter((c) => (viewingArchived ? !!c.archived : !c.archived))
  ).filter(
    (c) => compact || !unreadOnly || c.unread_count > 0 || !!c.marked_unread,
  );

  async function applyState(
    chat: Conversation,
    patch: ConversationStatePatch,
    notice: string,
  ) {
    setActionBusy(true);
    try {
      await updateConversationState(chat.id, patch);
      if (
        (patch.marked_unread === true || patch.archived === true) &&
        selectedId === chat.id
      ) {
        select("");
      }
      await refresh();
      toast(notice);
    } catch (e) {
      toast(reason(e));
    } finally {
      setActionBusy(false);
      setMenu(null);
    }
  }

  async function confirmRemoveChat() {
    if (!confirmDelete) return;
    const target = confirmDelete;
    setActionBusy(true);
    try {
      await deleteConversation(target.id);
      if (selectedId === target.id) select("");
      await refresh();
      toast("Chat deleted");
    } catch (e) {
      toast(reason(e));
    } finally {
      setActionBusy(false);
      setConfirmDelete(null);
    }
  }
  const composing = panel === "group" || panel === "chat";
  const pinned = !searching && !compact && list.some((c) => c.pinned);
  const context = (chat: Conversation, x: number, y: number) =>
    setMenu({ chat, x, y });
  return (
    <aside
      ref={sidebar}
      id="chat-list"
      className="sidebar chat-list"
      data-compact={compact && !composing}
      style={{ width: composing && compact ? undefined : width }}
    >
      <div
        role="separator"
        aria-label="Resize chat list"
        aria-controls="chat-list"
        aria-orientation="vertical"
        aria-valuemin={120}
        aria-valuemax={475}
        aria-valuenow={actual}
        tabIndex={0}
        className="chat-divider"
        title="Drag to resize. Double-click to reset."
        onPointerDown={(e) => {
          if (e.button !== 0 || !e.isPrimary) return;
          dragOffset.current = sidebar.current!.offsetWidth - e.clientX;
          e.currentTarget.setPointerCapture(e.pointerId);
        }}
        onPointerMove={(e) => {
          if (e.currentTarget.hasPointerCapture(e.pointerId))
            resize(e.clientX + dragOffset.current);
        }}
        onDoubleClick={() => setWidth(undefined)}
        onKeyDown={(e) => {
          const current = sidebar.current!.offsetWidth;
          if (e.key === "ArrowLeft") resize(current - 10);
          else if (e.key === "ArrowRight") resize(current + 10);
          else if (e.key === "Home") resize(120);
          else if (e.key === "End") resize(475);
          else if (e.key === "Enter") setWidth(undefined);
          else return;
          e.preventDefault();
        }}
      />
      {composing ? (
        <div
          className="compose-panel"
          style={{ minWidth: 0 }}
          onKeyDown={(e) => {
            if (e.key === "Escape") show(null);
          }}
        >
          {panel === "group" ? (
            <CreateGroupDialog close={() => show(null)} />
          ) : (
            <NewConversationDialog
              close={() => show(null)}
              group={() => show("group")}
              add={() => show("add")}
            />
          )}
        </div>
      ) : (
        <>
          <header className="chats-title">
            {viewingArchived && !compact && (
              <button
                className="icon"
                title="Back to chats"
                aria-label="Back to chats"
                onClick={() => setShowArchived(false)}
              >
                <Icon name="back" size={20} />
              </button>
            )}
            <h1>{viewingArchived ? "Archived" : "Chats"}</h1>
            <button
              className="icon"
              title="New chat"
              aria-label="New chat"
              onClick={() => show("chat")}
            >
              <Icon name="compose" size={23} />
            </button>
            <Menu label="Chat options" icon="dots" align="right">
              <button onClick={() => show("group")}>New group</button>
              <button onClick={() => show("add")}>Add contact</button>
              <Link href="/contacts">Contacts</Link>
              <Link href="/profile">Profile</Link>
              <Link href="/settings">Settings</Link>
              <FullScreenAction />
              {selected && (
                <button onClick={() => select("")}>Close conversation</button>
              )}
              <button onClick={() => show("about")}>About Signal Clone</button>
            </Menu>
          </header>
          <div
            className={"sidebar-search" + (scoped ? " scoped" : "")}
            onKeyDown={(e) => {
              if (e.key === "Escape") reset();
            }}
          >
            <Search
              key={scope + String(compact)}
              focus={scoped && !compact}
              value={query}
              set={set}
              placeholder={scoped ? "Search chat" : "Search"}
              prefix={
                scoped && selected ? (
                  <button
                    className="scope-clear"
                    title={selected.title}
                    aria-label="Exit chat search"
                    onClick={reset}
                  >
                    <Avatar
                      size={24}
                      name={selected.title}
                      color={selected.avatar_url}
                      group={selected.type === "GROUP"}
                    />
                    <Icon name="close" size={17} />
                  </button>
                ) : undefined
              }
            />
            {!scoped && (
              <button
                className="icon"
                title="Unread only"
                aria-pressed={unread}
                aria-label="Unread only"
                onClick={() => filter(!unread)}
              >
                <Icon name="filter" size={22} />
              </button>
            )}
          </div>
          {unreadOnly && !compact && (
            <button className="filter-tag" onClick={() => filter(false)}>
              Unread <Icon name="close" size={14} />
            </button>
          )}
          <div
            className={"scroll" + (searching ? " search-results" : "")}
            onKeyDown={(e) => {
              if (e.key === "Escape") reset();
            }}
          >
            <ErrorState
              message={error || results.error || people.error}
              retry={() => {
                set("");
                void refresh(true);
              }}
            />
            {loading || results.loading || people.loading ? (
              <LoadingState />
            ) : (
              <>
                {searching && list.length > 0 && <h3>Chats</h3>}
                {!searching && <InviteInbox />}
                {pinned && (
                  <>
                    <h3 className="list-label">Pinned</h3>
                    <ConversationList
                      compact={false}
                      items={list.filter((c) => c.pinned)}
                      onContextMenu={context}
                    />
                    {list.some((c) => !c.pinned) && (
                      <h3 className="list-label">Chats</h3>
                    )}
                  </>
                )}
                <ConversationList
                  items={pinned ? list.filter((c) => !c.pinned) : list}
                  compact={compact}
                  onContextMenu={context}
                />
                {!viewingArchived &&
                  !searching &&
                  !unread &&
                  archivedItems.length > 0 && (
                    <button
                      className="archived-bar"
                      onClick={() => setShowArchived(true)}
                    >
                      <Icon name="archive" size={19} />
                      {!compact && <span className="grow">Archived</span>}
                      <span className="archived-count">
                        {archivedItems.length}
                      </span>
                    </button>
                  )}
                {searching && !unreadOnly && people.items.length > 0 && (
                  <>
                    <h3>Contacts</h3>
                    <ContactList
                      searchRow
                      users={people.items.map((c) => c.user)}
                      onSelect={(u) =>
                        start(u.id)
                          .then(() => set(""))
                          .catch((e) => toast(reason(e)))
                      }
                    />
                  </>
                )}
                {searching && !unreadOnly ? (
                  <MessageResults
                    key={JSON.stringify([scope, searchText.trim()])}
                    empty={!list.length && !people.items.length && !error}
                  />
                ) : (
                  !list.length &&
                  !error && (
                    <EmptyState>
                      {searching
                        ? "No results found."
                        : unread && !compact
                          ? "You’re all caught up."
                          : "No conversations yet."}
                    </EmptyState>
                  )
                )}
              </>
            )}
          </div>
          {menu && (
            <ConversationContextMenu
              chat={menu.chat}
              x={menu.x}
              y={menu.y}
              busy={actionBusy}
              onClose={() => setMenu(null)}
              onUpdate={(patch, notice) => applyState(menu.chat, patch, notice)}
              onDelete={() => {
                const target = menu.chat;
                setMenu(null);
                setConfirmDelete(target);
              }}
            />
          )}
          {confirmDelete && (
            <ConfirmDialog
              title="Delete chat"
              close={() => setConfirmDelete(null)}
              action={() => void confirmRemoveChat()}
            >
              Messages in {confirmDelete.title} will be cleared from your chat
              list.
            </ConfirmDialog>
          )}
        </>
      )}
    </aside>
  );
}
