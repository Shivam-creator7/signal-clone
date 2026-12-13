import { ChatActions } from "./ChatActions";
import { useEffect, useState } from "react";
import type { Conversation } from "@/types/conversation";
import type { Member, Group } from "@/types/group";
import { getGroup, getGroupMembers } from "@/services/groupApi";
import { useWebSocket } from "@/hooks/useWebSocket";
import { useWorkspace } from "../layout/AppShell";
import { Avatar } from "../shared/Avatar";
import { Icon } from "../shared/Icon";
import { Unavailable } from "../shared/Menu";
import type { User } from "@/types/user";
import { Dialog } from "../shared/Dialog";
import { ErrorState } from "../shared/States";
import { GroupDetailsPanel } from "../groups/GroupDetailsPanel";
import { reason } from "@/services/api";
import { clock, day } from "@/utils/formatDate";

export function ChatHeader({
  chat,
  contact,
  open,
  setOpen,
  toggleSearch,
}: {
  chat: Conversation;
  contact?: User;
  open: boolean;
  setOpen: (value: boolean) => void;
  toggleSearch: () => void;
}) {
  const [details, setDetails] = useState<{
    group: Group;
    members: Member[];
  } | null>(null);
  const [error, setError] = useState("");
  const [version, bump] = useState(0);
  const { revision, subscribe, connected } = useWebSocket();
  const { refresh, select } = useWorkspace();
  const group = chat.type === "GROUP";
  const id = chat.id;
  useEffect(
    () =>
      subscribe((e) => {
        if (e.event === "group.updated" && e.data.conversation_id === id)
          bump((n) => n + 1);
      }),
    [subscribe, id],
  );
  useEffect(() => {
    if (!group || chat.left_at) return;
    let live = true;
    Promise.all([getGroup(id), getGroupMembers(id)])
      .then(([group, list]) => {
        if (live) {
          setDetails({ group, members: list.items });
          setError("");
        }
      })
      .catch((e) => {
        if (live) setError(reason(e));
      });
    return () => {
      live = false;
    };
  }, [group, id, revision, version, chat.left_at]);
  const stamp = chat.last_seen_at;
  const status = group
    ? details
      ? details.members.length +
        (details.members.length === 1 ? " member" : " members")
      : "Group"
    : !connected
      ? "Reconnecting…"
      : chat.online
        ? "Online"
        : stamp
          ? "Last seen " + day(stamp).toLowerCase() + " at " + clock(stamp)
          : "Offline";
  const title = group ? "Group details" : "Conversation details";
  return (
    <>
      <header className="chat-head">
        <button
          className="icon mobile-back"
          onClick={() => select("")}
          aria-label="Back"
        >
          <Icon name="back" />
        </button>
        <button
          aria-label={title}
          className="chat-identity"
          title={chat.left_at ? "You left the group." : status}
          disabled={group && !details}
          onClick={() => setOpen(true)}
        >
          <Avatar
            name={chat.title}
            color={chat.avatar_url}
            group={group}
            online={connected && !!chat.online}
            size={40}
          />
          <div className="min-w-0">
            <div className="flex min-w-0 items-center gap-1">
              <strong className="truncate">{chat.title}</strong>
              {contact && <Icon name="contact" size={16} />}
            </div>
            {!chat.left_at && (group || (chat.online && connected)) && (
              <small className={connected && chat.online ? "online" : ""}>
                {status}
              </small>
            )}
          </div>
        </button>
        <div className="chat-tools">
          {!chat.left_at && (
            <Unavailable name="Video call" icon="video" size={27} />
          )}
          {!group && <Unavailable name="Voice call" icon="call" size={24} />}
          <button
            className="icon"
            title="Search messages"
            aria-label="Search messages"
            onClick={toggleSearch}
          >
            <Icon name="search" size={26} />
          </button>
          <ChatActions
            chat={chat}
            group={details?.group}
            members={details?.members}
            open={() => setOpen(true)}
            changed={() => bump((n) => n + 1)}
          />
        </div>
      </header>
      <ErrorState message={error} retry={() => bump((n) => n + 1)} />
      {open && group && details && (
        <GroupDetailsPanel
          {...details}
          chat={chat}
          close={() => setOpen(false)}
          changed={() => {
            bump((n) => n + 1);
            void refresh();
          }}
        />
      )}
      {open && !group && (
        <Dialog title={title} close={() => setOpen(false)}>
          <div className="contact-hero">
            <Avatar name={chat.title} color={chat.avatar_url} size={260} />
          </div>
          <div className="setting-card profile-rows">
            <div>
              <Icon name="user" />
              <span>
                {chat.title}
                {contact?.about && (
                  <small className="block">{contact.about}</small>
                )}
              </span>
            </div>
            <details>
              <summary>Signal Connection</summary>
              <p className="muted">
                You have a direct conversation in this demo. Names are
                self-reported.
              </p>
            </details>
            <div>
              <Icon name="contact" />
              {contact ? "Saved in your contacts" : "Name not verified"}
            </div>
            <div>
              <Icon name="info" />
              {status}
            </div>
            <div>
              <Icon name="people" />
              {chat.shared_group_count || "No"}{" "}
              {chat.shared_group_count === 1 ? "group" : "groups"} in common
            </div>
          </div>
        </Dialog>
      )}
    </>
  );
}
