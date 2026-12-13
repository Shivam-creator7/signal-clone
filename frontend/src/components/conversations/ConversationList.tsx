import { useChatSearch } from "@/hooks/useChatSearch";
import { useWebSocket } from "@/hooks/useWebSocket";
import type { Conversation } from "@/types/conversation";
import { useMe } from "@/hooks/useAuth";
import { useWorkspace } from "../layout/AppShell";
import { Avatar } from "../shared/Avatar";
import { Icon } from "../shared/Icon";
import { relativeDate as shortDate } from "@/utils/formatDate";
import { MessageStatus } from "../chat/MessageStatus";

export function ConversationList({
  items,
  compact,
  onContextMenu,
}: {
  items: Conversation[];
  compact: boolean;
  onContextMenu?: (chat: Conversation, x: number, y: number) => void;
}) {
  const { selectedId, select } = useWorkspace();
  const me = useMe();
  const search = useChatSearch();
  const { connected } = useWebSocket();
  return items.map((c) => {
    const m = c.last_message;
    const group = c.type === "GROUP";
    const mine = m?.sender.id === me.id;
    const isUnread = c.unread_count > 0 || !!c.marked_unread;
    return (
      <button
        key={c.id}
        className="chat-row"
        title={compact ? c.title : undefined}
        aria-label={compact ? c.title : undefined}
        aria-current={!search.target && selectedId === c.id}
        onClick={() => {
          search.reset();
          select(c.id);
        }}
        onContextMenu={(e) => {
          if (!onContextMenu) return;
          e.preventDefault();
          onContextMenu(c, e.clientX, e.clientY);
        }}
      >
        <Avatar
          size="row"
          name={c.title}
          color={c.avatar_url}
          group={group}
          online={connected && !!c.online}
        />
        {compact ? (
          isUnread && (
            <span className={"count " + (!c.unread_count ? "dot" : "")}>
              {c.unread_count || ""}
            </span>
          )
        ) : (
          <div className="grow min-w-0">
            <div className="flex items-center gap-2">
              <strong className="truncate grow">{c.title}</strong>
              {c.muted && (
                <span className="row-flag" title="Muted" aria-label="Muted">
                  <Icon name="mute" size={14} />
                </span>
              )}
              {c.pinned && (
                <span className="row-flag" title="Pinned" aria-label="Pinned">
                  <Icon name="pin" size={14} />
                </span>
              )}
              <time>{shortDate(c.last_message_at || c.created_at)}</time>
            </div>
            {(m || isUnread || c.left_at || (group && c.created_by_me)) && (
              <div className="row-snippet">
                {m ? (
                  <>
                    <span
                      className={
                        "preview grow truncate " + (isUnread ? "unread" : "")
                      }
                    >
                      {group &&
                        !mine &&
                        m.sender.display_name.split(" ")[0] + ": "}
                      {m.content}
                    </span>
                  </>
                ) : (
                  <span className="grow preview truncate">
                    {c.left_at
                      ? "You left the group."
                      : group && c.created_by_me
                        ? "You created the group."
                        : ""}
                  </span>
                )}
                {mine && m && !isUnread && <MessageStatus message={m} />}
                {c.unread_count > 0 ? (
                  <span
                    className="count"
                    aria-label={c.unread_count + " unread"}
                  >
                    {c.unread_count}
                  </span>
                ) : (
                  c.marked_unread && (
                    <span className="count dot" aria-label="Marked as unread" />
                  )
                )}
              </div>
            )}
          </div>
        )}
      </button>
    );
  });
}
