import { useCallback, useEffect, useRef, useState } from "react";
import {
  deleteMessage,
  editMessage,
  getMessages,
  sendMessage,
} from "@/services/conversationApi";
import { reason } from "@/services/api";
import { deliver, merge, withCounts } from "@/utils/messageHelpers";
import type { Draft, Message, Pending, Counts } from "@/types/message";
import { useWebSocket } from "./useWebSocket";
import { useMe } from "./useAuth";

export function useMessages(id: string, refresh: () => void) {
  const { connected, subscribe, revision } = useWebSocket();
  const me = useMe();
  const [messages, setMessages] = useState<Message[]>([]);
  const [pending, setPending] = useState<Pending[]>([]);
  const [loading, setLoading] = useState(true);
  const [older, setOlder] = useState(false);
  const [more, setMore] = useState(false);
  const [error, setError] = useState("");
  const [reload, setReload] = useState(0);
  const first = useRef<number | null>(null);
  const cursor = useRef<number | null>(null);
  const receiptBuffer = useRef(new Map<string, Counts>());
  const active = useRef(true);
  // Queue live messages until the REST gap is filled so a later event cannot
  // advance the visible read boundary past a page that is still loading.
  const incomingQueue = useRef<Message[] | null>([]);
  const pendingRef = useRef<Pending[]>([]);
  useEffect(() => {
    pendingRef.current = pending;
  }, [pending]);
  const receive = useCallback(
    (batch: Message[]) => {
      const incoming = batch.map((m) => {
        const stats = receiptBuffer.current.get(m.id);
        return stats ? withCounts(m, stats) : m;
      });
      setMessages((old) => merge(old, incoming));
      const keys = new Set(
        batch
          .filter((m) => m.sender.id === me.id)
          .map((m) => m.client_message_id),
      );
      if (keys.size)
        setPending((old) => old.filter((p) => !keys.has(p.client_message_id)));
    },
    [me.id],
  );
  useEffect(() => {
    active.current = true;
    const unsub = subscribe((e) => {
      if (e.event === "message.reactions" && e.data.conversation_id === id)
        setMessages((old) =>
          old.map((m) =>
            m.id === e.data.message_id
              ? { ...m, reactions: e.data.reactions }
              : m,
          ),
        );
      if (e.event === "message.updated" && e.data.conversation_id === id)
        setMessages((old) =>
          old.map((m) => {
            if (m.id === e.data.message_id)
              return {
                ...m,
                content: e.data.content,
                edited_at: e.data.edited_at,
              };
            if (m.reply?.id === e.data.message_id)
              return {
                ...m,
                reply: { ...m.reply, content: e.data.content },
              };
            return m;
          }),
        );
      if (
        (e.event === "message.expired" || e.event === "message.deleted") &&
        e.data.conversation_id === id
      )
        setMessages((old) =>
          old
            .filter((m) => m.sequence !== e.data.sequence)
            .map((m) =>
              m.reply?.sequence === e.data.sequence ? { ...m, reply: null } : m,
            ),
        );
      if (e.event === "message.new" && e.data.conversation_id === id) {
        if (incomingQueue.current) incomingQueue.current.push(e.data);
        else receive([e.data]);
      }
      if (e.event === "message.status" && e.data.conversation_id === id) {
        const { message_id, receipt_counts } = e.data;
        receiptBuffer.current.set(message_id, receipt_counts);
        setMessages((old) =>
          old.map((m) =>
            m.id === message_id ? withCounts(m, receipt_counts) : m,
          ),
        );
      }
    });
    return () => {
      active.current = false;
      unsub();
    };
  }, [id, subscribe, receive]);

  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;
    async function recover() {
      incomingQueue.current ??= [];
      try {
        // Only pages from REST advance the cursor. Live rows merge independently by UUID.
        const previous = cursor.current;
        if (previous === null) {
          const page = await getMessages(id, {}, signal);
          if (signal.aborted) return;
          first.current = page.next_before;
          cursor.current = page.next_after ?? 0;
          setMore(page.has_more);
          receive(page.items);
          await deliver(id, page.items);
        } else {
          let after = previous;
          while (!signal.aborted) {
            const page = await getMessages(id, { after, limit: 100 }, signal);
            if (signal.aborted) return;
            receive(page.items);
            first.current ??= page.next_before;
            after = page.next_after ?? after;
            cursor.current = after;
            await deliver(id, page.items);
            if (!page.has_more) break;
          }
          // Re-fetch previously loaded rows, including statuses missed while offline.
          let before = previous + 1;
          while (
            first.current !== null &&
            before > first.current &&
            !signal.aborted
          ) {
            const page = await getMessages(id, { before, limit: 100 }, signal);
            if (signal.aborted) return;
            // A timed message may have expired while the socket was offline.
            const low = page.has_more ? (page.next_before ?? before) : 0;
            const high = before;
            const present = new Set(page.items.map((m) => m.sequence));
            setMessages((old) =>
              old.filter(
                (m) =>
                  !m.timer ||
                  m.sequence < low ||
                  m.sequence >= high ||
                  present.has(m.sequence),
              ),
            );
            const seen = page.items.filter((m) => m.sequence >= first.current!);
            receive(seen);
            await deliver(id, seen);
            if (!page.next_before || !page.has_more) break;
            before = page.next_before;
          }
        }
        if (!signal.aborted) setError("");
      } catch (e) {
        if (!signal.aborted) setError(reason(e));
      } finally {
        if (!signal.aborted) {
          const queued = incomingQueue.current;
          incomingQueue.current = null;
          if (queued?.length) receive(queued);
          setLoading(false);
        }
      }
    }
    void recover();
    return () => controller.abort();
  }, [id, revision, receive, reload]);
  const loadOlder = useCallback(
    async function loadOlder() {
      if (!first.current || older || !more) return;
      setOlder(true);
      try {
        const page = await getMessages(id, { before: first.current });
        if (!active.current) return;
        first.current = page.next_before;
        setMore(page.has_more);
        receive(page.items);
        await deliver(id, page.items);
        setError("");
      } catch (e) {
        setError(reason(e));
      } finally {
        setOlder(false);
      }
    },
    [older, more, id, receive],
  );
  const retry = useCallback(
    async ({ content, client_message_id, reply_to_id, attachment }: Draft) => {
      const draft = { content, client_message_id, reply_to_id, attachment };
      setPending((old) => [
        ...old.filter((p) => p.client_message_id !== client_message_id),
        draft,
      ]);
      try {
        const saved = await sendMessage(id, draft);
        if (active.current) receive([saved]);
        refresh();
      } catch (e) {
        setPending((old) =>
          old.map((p) =>
            p.client_message_id === client_message_id
              ? { ...p, failed: reason(e) }
              : p,
          ),
        );
      }
    },
    [id, receive, refresh],
  );
  useEffect(() => {
    if (!connected) return;
    for (const item of pendingRef.current) {
      if (item.failed) void retry(item);
    }
  }, [connected, retry]);
  const send = (
    content: string,
    reply_to_id?: string,
    attachment?: Draft["attachment"],
  ) =>
    retry({
      content,
      reply_to_id,
      attachment,
      client_message_id: crypto.randomUUID(),
    });
  async function edit(messageId: string, content: string) {
    const updated = await editMessage(id, messageId, content);
    if (active.current)
      setMessages((old) =>
        old.map((m) =>
          m.id === messageId
            ? { ...m, content: updated.content, edited_at: updated.edited_at }
            : m.reply?.id === messageId
              ? { ...m, reply: { ...m.reply, content: updated.content } }
              : m,
        ),
      );
    refresh();
  }
  async function remove(messageId: string, scope: "me" | "everyone") {
    await deleteMessage(id, messageId, scope);
    if (active.current)
      setMessages((old) =>
        old
          .filter((m) => m.id !== messageId)
          .map((m) => (m.reply?.id === messageId ? { ...m, reply: null } : m)),
      );
    refresh();
  }
  return {
    messages,
    pending,
    loading,
    older,
    more,
    error,
    reload: () => setReload((n) => n + 1),
    send,
    retry,
    edit,
    remove,
    loadOlder,
  };
}
