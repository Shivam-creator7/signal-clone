import type { Message } from "@/types/message";
import { clock } from "@/utils/formatDate";
import { Avatar, colors } from "../shared/Avatar";
import { MessageStatus } from "./MessageStatus";

export function MessageBubble({
  message: m,
  mine,
  group,
  found,
  joined,
  end,
}: {
  message: Message;
  mine: boolean;
  group: boolean;
  found: boolean;
  joined: boolean;
  end: boolean;
}) {
  const sender = m.sender;
  const ink =
    colors[sender.avatar_url as keyof typeof colors]?.[0] || "#c6d9ff";
  return (
    <div
      className={`line ${found ? "found" : ""} ${mine ? "mine" : ""} ${joined ? "joined" : ""} ${end ? "end" : ""}`}
      data-incoming={mine ? undefined : m.id}
      data-sequence={m.sequence}
    >
      {group && !mine && (
        <div className="w-8 shrink-0">
          {end && (
            <Avatar
              name={sender.display_name}
              color={sender.avatar_url}
              size={30}
            />
          )}
        </div>
      )}
      <div className="bubble">
        {group && !mine && !joined && (
          <b className="sender" style={{ color: ink }}>
            {sender.display_name}
          </b>
        )}
        <span className="body">{m.content}</span>
        <span className="meta">
          <time
            dateTime={m.created_at}
            title={new Date(m.created_at).toLocaleString()}
          >
            {clock(m.created_at)}
          </time>
          {mine && <MessageStatus message={m} />}
        </span>
      </div>
    </div>
  );
}
