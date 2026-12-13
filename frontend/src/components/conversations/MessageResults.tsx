import { useState, useEffect } from "react";
import { useChatSearch, type Hit } from "@/hooks/useChatSearch";
import { apiRequest, reason } from "@/services/api";
import { useMe } from "@/hooks/useAuth";
import { useWorkspace } from "../layout/AppShell";
import { Avatar } from "../shared/Avatar";
import { shortDate } from "@/utils/formatDate";
import { EmptyState, ErrorState, LoadingState } from "../shared/States";

function searchTime(stamp: string) {
  const minutes = Math.floor((Date.now() - Date.parse(stamp)) / 60000);
  if (minutes < 1) return "Now";
  if (minutes < 60) return minutes + "m";
  if (minutes < 1440) return Math.floor(minutes / 60) + "h";
  if (minutes < 10080)
    return new Date(stamp).toLocaleDateString([], { weekday: "short" });
  return shortDate(stamp);
}
function preview(content: string, q: string) {
  const i = content.toLowerCase().indexOf(q.toLowerCase());
  if (i < 0) return <b>{content}</b>;
  return (
    <>
      {i > 12 ? "…" : ""}
      {content.slice(Math.max(0, i - 12), i)}
      <b>{content.slice(i, i + q.length)}</b>
      {content.slice(i + q.length)}
    </>
  );
}
export function MessageResults({ empty }: { empty: boolean }) {
  const { query, scope, jump, target } = useChatSearch();
  const { items } = useWorkspace();
  const me = useMe();
  const q = query.trim();
  const [hits, setHits] = useState<Hit[]>([]);
  const [more, setMore] = useState(false);
  const [before, page] = useState<number>();
  const [busy, setBusy] = useState(true);
  const [error, setError] = useState("");
  const [retry, reload] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    const params = new URLSearchParams({ q });
    if (scope) params.set("conversation_id", scope);
    if (before) params.set("before", String(before));
    const timer = setTimeout(
      async () => {
        try {
          const data = await apiRequest<{ items: Hit[]; has_more: boolean }>(
            "/conversations/search/messages?" + params,
            { signal: controller.signal },
          );
          if (controller.signal.aborted) return;
          setHits((old) => (before ? [...old, ...data.items] : data.items));
          setMore(data.has_more);
        } catch (e) {
          if (!controller.signal.aborted) setError(reason(e));
        } finally {
          if (!controller.signal.aborted) setBusy(false);
        }
      },
      scope && !before ? 180 : 0,
    );
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [q, scope, before, retry]);
  const chats = new Map(items.map((c) => [c.id, c]));
  const visible = hits.filter((m) => chats.has(m.conversation_id));
  return (
    <>
      {!!visible.length && <h3>Messages</h3>}
      {visible.map((m) => {
        const chat = chats.get(m.conversation_id)!;
        const from = m.sender.id === me.id ? "You" : m.sender.display_name;
        const to =
          chat.type === "GROUP" || m.sender.id === me.id ? chat.title : "You";
        return (
          <button
            key={m.sequence}
            className="chat-row message-hit"
            aria-current={target?.sequence === m.sequence}
            onClick={() => jump(m)}
          >
            <Avatar
              size="row"
              name={m.sender.display_name}
              color={m.sender.avatar_url}
            />
            <div className="grow min-w-0">
              <div className="flex items-center gap-2">
                <strong className="truncate grow">
                  {from} to {to}
                </strong>
                <time
                  dateTime={m.created_at}
                  title={new Date(m.created_at).toLocaleString()}
                >
                  {searchTime(m.created_at)}
                </time>
              </div>
              <div className="row-snippet">
                <span className="preview truncate">
                  {preview(m.content, q)}
                </span>
              </div>
            </div>
          </button>
        );
      })}
      {busy ? (
        <LoadingState />
      ) : error ? (
        <ErrorState
          message={error}
          retry={() => {
            setError("");
            setBusy(true);
            reload((n) => n + 1);
          }}
        />
      ) : more ? (
        <button
          className="link block mx-auto"
          onClick={() => {
            setBusy(true);
            page(hits.at(-1)?.sequence);
          }}
        >
          More messages
        </button>
      ) : !visible.length && empty ? (
        <EmptyState>No results found.</EmptyState>
      ) : null}
    </>
  );
}
