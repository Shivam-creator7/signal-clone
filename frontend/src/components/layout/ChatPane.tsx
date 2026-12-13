import { useChatSearch } from "@/hooks/useChatSearch";
import { useMe } from "@/hooks/useAuth";
import { Avatar } from "../shared/Avatar";
import { day } from "@/utils/formatDate";
import { useState, type CSSProperties } from "react";
import type { Conversation } from "@/types/conversation";
import type { Message } from "@/types/message";
import { useMessages } from "@/hooks/useMessages";
import { useTyping } from "@/hooks/useTyping";
import { useWorkspace } from "./AppShell";
import { ChatHeader } from "../chat/ChatHeader";
import { MessageList } from "../chat/MessageList";
import { MessageComposer } from "../chat/MessageComposer";
import { useToast } from "@/hooks/useToast";
import { Icon, Mark } from "../shared/Icon";
import { ContactIntro } from "../chat/ContactIntro";

export function ChatPane({ chat }: { chat: Conversation }) {
  const { refresh, contacts } = useWorkspace();
  const toast = useToast();
  const state = useMessages(chat.id, refresh);
  const { typingUsers, onInput, stop } = useTyping(chat.id);
  const [details, setDetails] = useState(false);
  const [reply, setReply] = useState<Message>();
  const [editing, setEditing] = useState<Message>();
  const search = useChatSearch();
  const saved = contacts.find((c) => c.id === chat.peer_id);
  const group = chat.type === "GROUP";
  const me = useMe();
  const color =
    group && typeof window !== "undefined"
      ? localStorage.getItem("chat-color:" + me.id + chat.id)
      : null;
  return (
    <section className="pane" style={{ "--outgoing": color } as CSSProperties}>
      <ChatHeader
        chat={chat}
        contact={saved}
        open={details}
        setOpen={setDetails}
        toggleSearch={search.toggle}
      />
      <MessageList
        id={chat.id}
        group={group}
        state={state}
        onReply={
          chat.left_at
            ? undefined
            : (m) => {
                setEditing(undefined);
                setReply(m);
              }
        }
        onEdit={
          chat.left_at
            ? undefined
            : (m) => {
                setReply(undefined);
                setEditing(m);
              }
        }
        onDelete={
          chat.left_at
            ? undefined
            : (m, scope) => state.remove(m.id, scope)
        }
        departure={
          chat.left_at && <Departure chat={chat} stamp={chat.left_at} />
        }
      >
        {group && (
          <>
            <section className="intro">
              <Avatar
                group
                size={90}
                name={chat.title}
                color={chat.avatar_url}
              />
              <button
                className="intro-title"
                disabled={!!chat.left_at}
                onClick={() => setDetails(true)}
              >
                {chat.title}
              </button>
              {chat.left_at ? (
                <p>
                  <Icon name="people" size={16} />
                  {chat.member_count
                    ? chat.member_count +
                      (chat.member_count === 1
                        ? " group member"
                        : " group members")
                    : "No group members"}
                  {chat.invited ? " (+" + chat.invited + " invited)" : ""}
                </p>
              ) : (
                <>
                  <p>
                    {chat.member_count === 1
                      ? "No other group members yet"
                      : chat.member_count + " members"}
                  </p>
                  {!!chat.invited && <small>(+{chat.invited} invited)</small>}
                </>
              )}
            </section>
            {!chat.left_at && !state.messages.length && (
              <div className="group-event">
                <div className="date">{day(chat.created_at)}</div>
                {chat.created_by_me
                  ? "You created the group."
                  : "You joined the group."}
              </div>
            )}
          </>
        )}
        {!group && (
          <ContactIntro
            chat={chat}
            saved={!!saved}
            open={() => setDetails(true)}
          />
        )}
      </MessageList>
      {!!typingUsers.length && (
        <div role="status" className="typing">
          <i />
          <i />
          <i />
          {!group
            ? chat.title
            : typingUsers.length === 1
              ? "Someone"
              : "Several people"}{" "}
          {typingUsers.length > 1 ? "are" : "is"} typing
        </div>
      )}
      <MessageComposer
        key={editing?.id ?? "compose"}
        reply={reply}
        cancelReply={() => setReply(undefined)}
        editing={editing}
        cancelEdit={() => setEditing(undefined)}
        saveEdit={async (messageId, content) => {
          await state.edit(messageId, content);
          setEditing(undefined);
        }}
        onEditLast={() => {
          const lastMine = [...state.messages]
            .reverse()
            .find((m) => m.sender.id === me.id && !m.attachment);
          if (lastMine) {
            setReply(undefined);
            setEditing(lastMine);
          }
        }}
        left={!!chat.left_at}
        send={
          chat.left_at
            ? () => toast("You are no longer a member of the group.")
            : (text, attachment) => {
                void state.send(text, reply?.id, attachment);
                setReply(undefined);
              }
        }
        onInput={onInput}
        stop={stop}
      />
    </section>
  );
}
function Departure({ chat, stamp }: { chat: Conversation; stamp: string }) {
  return (
    <div className="group-event departure">
      <div className="date">{day(stamp)}</div>
      <details>
        <summary>
          <Icon name="people" size={16} />2 group updates
        </summary>
        <p>
          <Icon name="people" size={20} />
          {chat.created_by_me
            ? "You created the group."
            : "You joined the group."}
        </p>
        <p>
          <Icon name="logout" size={20} />
          You left the group.
        </p>
      </details>
    </div>
  );
}
export function EmptyChatState() {
  const { show } = useWorkspace();
  return (
    <section className="pane center empty-pane">
      <Mark size={68} />
      <h2>Signal Clone</h2>
      <p className="muted">Select a conversation to start messaging.</p>
      <button className="link" onClick={() => show("chat")}>
        Start a new chat
      </button>
    </section>
  );
}
