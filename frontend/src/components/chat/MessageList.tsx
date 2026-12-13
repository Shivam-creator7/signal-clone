import {
  Fragment,
  type ReactNode,
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import { useMe } from "@/hooks/useAuth";
import { useToast } from "@/hooks/useToast";
import type { useMessages } from "@/hooks/useMessages";
import type { Message } from "@/types/message";
import { markConversationRead } from "@/services/conversationApi";
import { reason } from "@/services/api";
import { day } from "@/utils/formatDate";
import { useWorkspace } from "../layout/AppShell";
import { Icon } from "../shared/Icon";
import { LoadingState, ErrorState } from "../shared/States";
import { MessageBubble } from "./MessageBubble";
import { useChatSearch } from "@/hooks/useChatSearch";

function adjacent(a: Message | undefined, b: Message | undefined) {
  return (
    !!a &&
    !!b &&
    a.sender.id === b.sender.id &&
    day(a.created_at) === day(b.created_at) &&
    Date.parse(b.created_at) - Date.parse(a.created_at) < 300000
  );
}
export function MessageList({
  id,
  group,
  departure,
  state,
  children,
  onReply,
  onEdit,
  onDelete,
}: {
  children: ReactNode;
  onReply?: (message: Message) => void;
  onEdit?: (message: Message) => void;
  onDelete?: (message: Message, scope: "me" | "everyone") => Promise<void>;
  id: string;
  group: boolean;
  departure?: ReactNode;
  state: ReturnType<typeof useMessages>;
}) {
  const {
    messages,
    pending,
    loading,
    more,
    older,
    error,
    reload,
    retry,
    loadOlder,
  } = state;
  const me = useMe();
  const toast = useToast();
  const { refresh } = useWorkspace();
  const scroll = useRef<HTMLDivElement>(null);
  const near = useRef(true);
  const last = useRef("");
  const anchor = useRef<{ sequence: string; height: number } | null>(null);
  const readThrough = useRef(0);
  const [jump, setJump] = useState(false);
  const latest = messages.at(-1);
  const { target } = useChatSearch();
  const located = useRef<typeof target>(undefined);

  const read = useCallback(() => {
    const el = scroll.current;
    if (
      departure ||
      (target && target !== located.current) ||
      !el ||
      !document.hasFocus() ||
      document.hidden ||
      document.querySelector("dialog[open],.group-sheet")
    )
      return;
    const box = el.getBoundingClientRect();
    const rows = Array.from(
      el.querySelectorAll<HTMLElement>("[data-incoming]"),
    ).reverse();
    const row = rows.find((r) => {
      const rect = r.getBoundingClientRect();
      return rect.bottom <= box.bottom + 1 && rect.bottom > box.top;
    });
    const seq = Number(row?.dataset.sequence);
    if (!row || seq <= readThrough.current) return;
    readThrough.current = seq;
    markConversationRead(id, row.dataset.incoming!)
      .then(() => refresh())
      .catch((e) => {
        if (readThrough.current === seq) readThrough.current = 0;
        toast(reason(e));
      });
  }, [id, refresh, toast, target, departure]);
  useLayoutEffect(() => {
    const el = scroll.current;
    if (!el) return;
    if (target && located.current !== target && !loading) {
      const match = el.querySelector<HTMLElement>(
        `[data-sequence="${target.sequence}"]`,
      );
      if (match) {
        anchor.current = null;
        located.current = target;
        last.current = latest?.id || "";
        match.scrollIntoView({ block: "center" });
        near.current = el.scrollHeight - el.clientHeight - el.scrollTop < 68;
        const frame = requestAnimationFrame(read);
        return () => cancelAnimationFrame(frame);
      }
      if (more && !error) {
        if (!older) {
          const frame = requestAnimationFrame(() => void loadOlder());
          return () => cancelAnimationFrame(frame);
        }
        return;
      }
    }
    if (
      anchor.current &&
      String(messages[0]?.sequence) !== anchor.current.sequence
    ) {
      el.scrollTop += el.scrollHeight - anchor.current.height;
      anchor.current = null;
    } else if (
      near.current ||
      pending.length ||
      (latest?.sender.id === me.id && latest.id !== last.current)
    ) {
      el.scrollTop = el.scrollHeight;
    } else if (latest && latest.id !== last.current) {
      requestAnimationFrame(() => setJump(true));
    }
    last.current = latest?.id || "";
    const frame = requestAnimationFrame(read);
    return () => cancelAnimationFrame(frame);
  }, [
    latest,
    messages,
    pending,
    me.id,
    read,
    loading,
    target,
    older,
    more,
    error,
    loadOlder,
  ]);
  useEffect(() => {
    window.addEventListener("focus", read);
    document.addEventListener("visibilitychange", read);
    const timer = window.setInterval(read, 1500);
    return () => {
      window.removeEventListener("focus", read);
      document.removeEventListener("visibilitychange", read);
      clearInterval(timer);
    };
  }, [read]);
  function olderPage() {
    const el = scroll.current;
    if (!el || older || !more) return;
    anchor.current = {
      sequence: String(messages[0]?.sequence),
      height: el.scrollHeight,
    };
    void loadOlder();
  }
  return (
    <>
      <div className="history">
        <div
          className="feed"
          ref={scroll}
          onScroll={(e) => {
            const el = e.currentTarget;
            near.current =
              el.scrollHeight - el.clientHeight - el.scrollTop < 68;
            if (near.current) setJump(false);
            if (el.scrollTop < 35) olderPage();
            read();
          }}
        >
          <ErrorState message={error} retry={reload} />
          {!loading && !more && !error && children}
          {loading ? <LoadingState /> : null}
          {more && (
            <button
              className="link block mx-auto"
              disabled={older}
              onClick={olderPage}
            >
              {older ? "Loading…" : "Load earlier messages"}
            </button>
          )}
          {messages.map((m, i) => (
            <Fragment key={m.id}>
              {(!i ||
                day(messages[i - 1].created_at) !== day(m.created_at)) && (
                <div className="date">
                  <span>{day(m.created_at)}</span>
                </div>
              )}
              <MessageBubble
                onReply={onReply}
                onEdit={onEdit}
                onDelete={onDelete}
                message={m}
                found={m.sequence === target?.sequence}
                mine={m.sender.id === me.id}
                group={group}
                joined={adjacent(messages[i - 1], m)}
                end={!adjacent(m, messages[i + 1])}
              />
            </Fragment>
          ))}
          {!loading && !error && departure}
          {pending.map((p) => (
            <div key={p.client_message_id} className="line mine">
              <div className="bubble">
                <span className="body">{p.content}</span>
                <div className="pending">
                  {p.failed ? (
                    <>
                      {p.failed}{" "}
                      <button className="underline" onClick={() => retry(p)}>
                        Retry
                      </button>
                    </>
                  ) : (
                    "Sending…"
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
        {jump && (
          <button
            className="jump"
            onClick={() => {
              const el = scroll.current!;
              el.scrollTop = el.scrollHeight;
              setJump(false);
            }}
          >
            <Icon name="down" size={17} />
            New messages
          </button>
        )}
      </div>
    </>
  );
}
