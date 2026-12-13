import type { Conversation } from "@/types/conversation";
import { Avatar } from "../shared/Avatar";
import { Icon } from "../shared/Icon";

export function ContactIntro({
  chat,
  saved,
  open,
}: {
  chat: Conversation;
  saved: boolean;
  open: () => void;
}) {
  const count = chat.shared_group_count;
  return (
    <section className="intro">
      <Avatar name={chat.title} color={chat.avatar_url} size={90} />
      <button
        className="intro-title"
        onClick={open}
        aria-label={"View profile of " + chat.title}
      >
        <span>{chat.title}</span>
        <Icon name="next" size={23} />
      </button>
      {!saved && (
        <div
          className="unverified"
          title="This number is not in your saved contacts. Demo names are self-reported."
        >
          <Icon name="unknown" size={18} />
          Name not verified
        </div>
      )}
      {count !== undefined && (
        <p>
          <Icon name="people" size={17} />
          {count || "No"} {count === 1 ? "group" : "groups"} in common
        </p>
      )}
    </section>
  );
}
