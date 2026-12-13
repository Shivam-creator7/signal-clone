import type { Message } from "@/types/message";
import { clock } from "@/utils/formatDate";
import { Avatar, colors } from "../shared/Avatar";
import { MessageStatus } from "./MessageStatus";
import { useMe } from "@/hooks/useAuth";
import { useChatSearch } from "@/hooks/useChatSearch";
import { useEffect, useRef, useState } from "react";
import { apiRequest, post, reason } from "@/services/api";
import { useToast } from "@/hooks/useToast";
import { Menu } from "../shared/Menu";
import { Dialog } from "../shared/Dialog";
import { AttachmentView } from "./AttachmentView";
import { Icon } from "../shared/Icon";

const QUICK_REACTIONS = ["❤️", "👍", "👎", "😂", "😮", "😢"];

function isJumboEmoji(text: string): boolean {
  const trimmed = text.trim();
  if (!trimmed || trimmed.length > 24) return false;
  const stripped = trimmed.replace(/\s+/g, "");
  if (!stripped) return false;
  const emojiOnly = /^(\p{Extended_Pictographic}|\u200d|\ufe0f|\u20e3)+$/u;
  if (!emojiOnly.test(stripped)) return false;
  const count = (stripped.match(/\p{Extended_Pictographic}/gu) || []).length;
  return count >= 1 && count <= 3;
}

export function MessageBubble({
  message: m,
  mine,
  group,
  found,
  joined,
  end,
  onReply,
  onEdit,
  onDelete,
}: {
  message: Message;
  mine: boolean;
  group: boolean;
  found: boolean;
  joined: boolean;
  end: boolean;
  onReply?: (message: Message) => void;
  onEdit?: (message: Message) => void;
  onDelete?: (message: Message, scope: "me" | "everyone") => Promise<void>;
}) {
  const me = useMe();
  const search = useChatSearch();
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  const [infoOpen, setInfoOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [sheetOpen, setSheetOpen] = useState(false);
  const pressTimer = useRef<number>(0);
  const pressStart = useRef<{ x: number; y: number } | null>(null);

  useEffect(() => () => clearTimeout(pressTimer.current), []);

  useEffect(() => {
    if (!sheetOpen) return;
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") setSheetOpen(false);
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [sheetOpen]);

  async function react(emoji: string) {
    if (busy) return;
    setBusy(true);
    try {
      await apiRequest(
        `/conversations/${m.conversation_id}/messages/${m.id}/reaction`,
        post({ emoji: m.reactions?.[me.id] === emoji ? null : emoji }),
      );
    } catch (e) {
      toast(reason(e));
    } finally {
      setBusy(false);
    }
  }

  function copyText() {
    void navigator.clipboard
      .writeText(m.content)
      .then(() => toast("Message copied"))
      .catch(() => toast("Could not copy this message."));
  }

  const sender = m.sender;
  const ink =
    colors[sender.avatar_url as keyof typeof colors]?.[0] || "#c6d9ff";
  const hasReactions = !!Object.keys(m.reactions || {}).length;
  const jumbo =
    !m.attachment && !m.reply_to_id && isJumboEmoji(m.content);

  return (
    <div
      className={`line ${found ? "found" : ""} ${mine ? "mine" : ""} ${joined ? "joined" : ""} ${end ? "end" : ""} ${hasReactions ? "has-reactions" : ""}`}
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
      <div
        className={`bubble ${jumbo ? "jumbo-emoji" : ""}`}
        onContextMenu={(e) => {
          if (!onReply) return;
          e.preventDefault();
          setSheetOpen(true);
        }}
        onPointerDown={(e) => {
          if (!onReply || e.pointerType === "mouse") return;
          pressStart.current = { x: e.clientX, y: e.clientY };
          clearTimeout(pressTimer.current);
          pressTimer.current = window.setTimeout(() => {
            setSheetOpen(true);
          }, 420);
        }}
        onPointerMove={(e) => {
          if (!pressStart.current) return;
          if (
            Math.hypot(
              e.clientX - pressStart.current.x,
              e.clientY - pressStart.current.y,
            ) > 8
          ) {
            clearTimeout(pressTimer.current);
            pressStart.current = null;
          }
        }}
        onPointerUp={() => {
          clearTimeout(pressTimer.current);
          pressStart.current = null;
        }}
        onPointerCancel={() => {
          clearTimeout(pressTimer.current);
          pressStart.current = null;
        }}
      >
        {m.attachment && <AttachmentView message={m} />}
        {m.reply_to_id &&
          (m.reply ? (
            <button
              className="quoted-message"
              onClick={() => search.jump(m.reply!)}
              aria-label="Go to quoted message"
            >
              <b>
                {m.reply.sender.id === me.id
                  ? "You"
                  : m.reply.sender.display_name}
              </b>
              <span>{m.reply.content}</span>
            </button>
          ) : (
            <div className="quoted-message">Message unavailable</div>
          ))}
        {group && !mine && !joined && (
          <b className="sender" style={{ color: ink }}>
            {sender.display_name}
          </b>
        )}
        {(!m.attachment || m.content !== m.attachment.name) && (
          <span className="body">{m.content}</span>
        )}
        <span className="meta">
          {m.edited_at && <span className="edited">Edited</span>}
          <time
            dateTime={m.created_at}
            title={new Date(m.created_at).toLocaleString()}
          >
            {clock(m.created_at)}
          </time>
          {mine && <MessageStatus message={m} />}
        </span>
        {hasReactions && (
          <div className="reaction-badges">
            {Array.from(new Set(Object.values(m.reactions || {}))).map(
              (emoji) => {
                const count = Object.values(m.reactions || {}).filter(
                  (value) => value === emoji,
                ).length;
                return (
                  <button
                    key={emoji}
                    disabled={!onReply || busy}
                    aria-label={`Reaction ${emoji}, ${count}`}
                    aria-pressed={m.reactions?.[me.id] === emoji}
                    onClick={() => void react(emoji)}
                  >
                    {emoji}
                    {count > 1 ? ` ${count}` : ""}
                  </button>
                );
              },
            )}
          </div>
        )}
      </div>
      {onReply && (
        <div className="message-hover-actions">
          <Menu label="React to message" icon="heartPlus">
            <div className="reaction-picker">
              {QUICK_REACTIONS.map((emoji) => (
                <button
                  key={emoji}
                  disabled={busy}
                  aria-label={`React ${emoji}`}
                  onClick={() => void react(emoji)}
                >
                  {emoji}
                </button>
              ))}
            </div>
          </Menu>
          <button
            className="icon message-reply-action"
            aria-label="Reply to message"
            title="Reply"
            onClick={() => onReply(m)}
          >
            <Icon name="reply" size={19} />
          </button>
          <Menu label="Message actions" icon="dots">
            <button onClick={() => onReply(m)}>Reply</button>
            {mine && onEdit && !m.attachment && (
              <button onClick={() => onEdit(m)}>Edit</button>
            )}
            <button onClick={copyText}>Copy text</button>
            <button onClick={() => setInfoOpen(true)}>Info</button>
            {onDelete && (
              <button
                className="danger-text"
                onClick={() => setDeleteOpen(true)}
              >
                Delete
              </button>
            )}
          </Menu>
        </div>
      )}
      {sheetOpen && onReply && (
        <div
          className="msg-sheet-backdrop"
          onClick={() => setSheetOpen(false)}
        >
          <div className="msg-sheet" onClick={(e) => e.stopPropagation()}>
            <div className="msg-sheet-reactions" role="group" aria-label="Quick reactions">
              {QUICK_REACTIONS.map((emoji) => (
                <button
                  key={emoji}
                  type="button"
                  disabled={busy}
                  aria-label={`React ${emoji}`}
                  onClick={() => {
                    setSheetOpen(false);
                    void react(emoji);
                  }}
                >
                  {emoji}
                </button>
              ))}
            </div>
            <div className="msg-sheet-menu" role="menu">
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  setSheetOpen(false);
                  onReply(m);
                }}
              >
                <Icon name="reply" size={18} />
                Reply
              </button>
              {mine && onEdit && !m.attachment && (
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setSheetOpen(false);
                    onEdit(m);
                  }}
                >
                  <Icon name="compose" size={18} />
                  Edit
                </button>
              )}
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  setSheetOpen(false);
                  copyText();
                }}
              >
                <Icon name="copy" size={18} />
                Copy
              </button>
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  setSheetOpen(false);
                  setInfoOpen(true);
                }}
              >
                <Icon name="info" size={18} />
                Info
              </button>
              {onDelete && (
                <button
                  type="button"
                  role="menuitem"
                  className="danger-text"
                  onClick={() => {
                    setSheetOpen(false);
                    setDeleteOpen(true);
                  }}
                >
                  <Icon name="trash" size={18} />
                  Delete
                </button>
              )}
            </div>
          </div>
        </div>
      )}
      {infoOpen && (
        <Dialog title="Message info" drawer close={() => setInfoOpen(false)}>
          <div className="stack">
            <div className="info-card">
              <p className="body">{m.content}</p>
            </div>
            <div>
              <strong>Sender</strong>
              <p className="muted">
                {mine ? "You" : m.sender.display_name}
              </p>
            </div>
            <div>
              <strong>Sent</strong>
              <p className="muted">
                {new Date(m.created_at).toLocaleString()}
              </p>
            </div>
            {m.edited_at && (
              <div>
                <strong>Edited</strong>
                <p className="muted">
                  {new Date(m.edited_at).toLocaleString()}
                </p>
              </div>
            )}
            {mine && (
              <div>
                <strong>Delivery</strong>
                <p className="muted">
                  Delivered to {m.receipt_counts.delivered} of{" "}
                  {m.receipt_counts.total} · Read by {m.receipt_counts.read}
                </p>
              </div>
            )}
          </div>
        </Dialog>
      )}
      {deleteOpen && onDelete && (
        <Dialog
          title="Delete selected message?"
          close={() => setDeleteOpen(false)}
        >
          <p className="muted">
            {mine
              ? "Choose whether to remove this message for you or everyone in the chat."
              : "This message will be removed from your chat view."}
          </p>
          <div className="flex flex-wrap gap-2 mt-6 justify-end">
            <button
              type="button"
              className="secondary"
              disabled={busy}
              onClick={() => setDeleteOpen(false)}
            >
              Cancel
            </button>
            <button
              type="button"
              className={mine ? "secondary" : "primary danger"}
              disabled={busy}
              onClick={async () => {
                setBusy(true);
                try {
                  await onDelete(m, "me");
                  setDeleteOpen(false);
                } catch (e) {
                  toast(reason(e));
                } finally {
                  setBusy(false);
                }
              }}
            >
              Delete for me
            </button>
            {mine && (
              <button
                type="button"
                className="primary danger"
                disabled={busy}
                onClick={async () => {
                  setBusy(true);
                  try {
                    await onDelete(m, "everyone");
                    setDeleteOpen(false);
                  } catch (e) {
                    toast(reason(e));
                  } finally {
                    setBusy(false);
                  }
                }}
              >
                Delete for everyone
              </button>
            )}
          </div>
        </Dialog>
      )}
    </div>
  );
}
