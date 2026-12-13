import { useCallback, useEffect, useRef, useState } from "react";
import { getConversations, getMessages } from "@/services/conversationApi";
import { getInvites, type Invitation } from "@/services/groupApi";
import { getContacts } from "@/services/contactApi";
import type { Conversation } from "@/types/conversation";
import type { User } from "@/types/user";
import { deliver } from "@/utils/messageHelpers";
import { reason } from "@/services/api";
import { useWebSocket } from "./useWebSocket";
import { useMe } from "./useAuth";
import { useToast } from "./useToast";

export function useConversations() {
  const { subscribe, revision } = useWebSocket();
  const me = useMe();
  const toast = useToast();
  const [invitations, setInvitations] = useState<Invitation[]>([]);
  const [items, setItems] = useState<Conversation[]>([]);
  const [contacts, setContacts] = useState<User[]>([]);
  const [selectedId, select] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const itemsRef = useRef<Conversation[]>([]);
  useEffect(() => {
    itemsRef.current = items;
  }, [items]);
  const request = useRef<AbortController | null>(null);
  const refresh = useCallback(async (recover = false) => {
    request.current?.abort();
    const controller = new AbortController();
    request.current = controller;
    const signal = controller.signal;
    try {
      const [chats, saved, inbox] = await Promise.all([
        getConversations("", signal),
        getContacts("", signal),
        getInvites(signal),
      ]);
      if (signal.aborted) return;
      setInvitations(inbox.items);
      setItems(chats.items);
      setContacts(saved.items.map((c) => c.user));
      select((id) => (chats.items.some((c) => c.id === id) ? id : ""));
      setError("");
      // Initial delivery does not mark anything read.
      if (recover)
        for (const chat of chats.items) {
          if (signal.aborted) return;
          if (chat.unread_count) {
            const page = await getMessages(chat.id, {}, signal);
            if (!signal.aborted) await deliver(chat.id, page.items);
          }
        }
    } catch (e) {
      if (!signal.aborted) setError(reason(e));
    } finally {
      if (!signal.aborted) setLoading(false);
    }
  }, []);
  useEffect(() => {
    let timer: number;
    const schedule = () => {
      clearTimeout(timer);
      timer = window.setTimeout(() => refresh(), 65);
    };
    const unsub = subscribe((e) => {
      if (e.event === "group.revoked") {
        const id = e.data.conversation_id;
        request.current?.abort();
        setItems((prev) => prev.filter((c) => c.id !== id));
        select((old) => (old === id ? "" : old));
        toast("You’re no longer in this group.");
        schedule();
      }
      if (e.event === "message.new") {
        const message = e.data;
        void deliver(message.conversation_id, [message]).catch(schedule);
        const muted = itemsRef.current.find(
          (c) => c.id === message.conversation_id,
        )?.muted;
        if (
          !muted &&
          message.sender.id !== me.id &&
          (selectedId !== message.conversation_id || !document.hasFocus())
        )
          toast("New message from " + message.sender.display_name);
      }
      if (e.event === "error") toast(e.data.message);
      if (
        [
          "message.new",
          "message.expired",
          "message.status",
          "presence.update",
          "group.updated",
          "conversation.updated",
          "invitations.updated",
          "groups.changed",
        ].includes(e.event)
      )
        schedule();
    });
    return () => {
      unsub();
      clearTimeout(timer);
    };
  }, [subscribe, refresh, toast, selectedId, me.id]);
  useEffect(() => {
    const timer = setTimeout(() => refresh(true), 0);
    return () => {
      clearTimeout(timer);
      request.current?.abort();
    };
  }, [refresh, revision]);
  const open = (chat: Conversation) => {
    setItems((old) => [chat, ...old.filter((c) => c.id !== chat.id)]);
    select(chat.id);
    void refresh();
  };
  return {
    items,
    contacts,
    invitations,
    selectedId,
    select,
    open,
    refresh,
    loading,
    error,
    selected: items.find((c) => c.id === selectedId),
  };
}
