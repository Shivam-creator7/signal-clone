import { useEffect, useLayoutEffect, useRef, useState } from "react";
import type { Conversation } from "@/types/conversation";
import type {
  ConversationStatePatch,
  MuteDuration,
} from "@/services/conversationApi";
import { Icon } from "../shared/Icon";

export const MUTE_OPTIONS: { label: string; value: MuteDuration }[] = [
  { label: "1 hour", value: "1h" },
  { label: "8 hours", value: "8h" },
  { label: "1 day", value: "24h" },
  { label: "7 days", value: "7d" },
  { label: "Always", value: "always" },
];

export function ConversationContextMenu({
  chat,
  x,
  y,
  busy,
  onClose,
  onUpdate,
  onDelete,
}: {
  chat: Conversation;
  x: number;
  y: number;
  busy: boolean;
  onClose: () => void;
  onUpdate: (patch: ConversationStatePatch, notice: string) => void;
  onDelete: () => void;
}) {
  const menuRef = useRef<HTMLDivElement>(null);
  const [pos, setPos] = useState({ left: x, top: y });
  const [muteOpen, setMuteOpen] = useState(false);
  const [flipSub, setFlipSub] = useState(false);

  const isUnread = chat.unread_count > 0 || !!chat.marked_unread;

  useLayoutEffect(() => {
    const el = menuRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const pad = 8;
    const left = Math.max(
      pad,
      Math.min(x, window.innerWidth - rect.width - pad),
    );
    const top = Math.max(
      pad,
      Math.min(y, window.innerHeight - rect.height - pad),
    );
    setPos({ left, top });
    setFlipSub(left + rect.width + 160 > window.innerWidth);
  }, [x, y]);

  useEffect(() => {
    function handleOutside(e: PointerEvent) {
      if (!menuRef.current?.contains(e.target as Node)) onClose();
    }
    function handleKey(e: KeyboardEvent) {
      if (e.key === "Escape") {
        e.stopPropagation();
        if (muteOpen) setMuteOpen(false);
        else onClose();
      }
    }
    function handleViewport() {
      onClose();
    }
    document.addEventListener("pointerdown", handleOutside);
    document.addEventListener("keydown", handleKey);
    window.addEventListener("resize", handleViewport);
    window.addEventListener("scroll", handleViewport, true);
    return () => {
      document.removeEventListener("pointerdown", handleOutside);
      document.removeEventListener("keydown", handleKey);
      window.removeEventListener("resize", handleViewport);
      window.removeEventListener("scroll", handleViewport, true);
    };
  }, [onClose, muteOpen]);

  return (
    <div
      ref={menuRef}
      role="menu"
      aria-label={"Actions for " + chat.title}
      className="context-menu"
      style={{ left: pos.left, top: pos.top }}
    >
      <button
        type="button"
        role="menuitem"
        disabled={busy}
        onClick={() =>
          onUpdate(
            { marked_unread: !isUnread },
            isUnread ? "Marked as read" : "Marked as unread",
          )
        }
      >
        <Icon name="unread" size={18} />
        <span className="grow">
          {isUnread ? "Mark as read" : "Mark as unread"}
        </span>
      </button>

      <button
        type="button"
        role="menuitem"
        disabled={busy}
        onClick={() =>
          onUpdate(
            { pinned: !chat.pinned },
            chat.pinned ? "Chat unpinned" : "Chat pinned",
          )
        }
      >
        <Icon name="pin" size={18} />
        <span className="grow">{chat.pinned ? "Unpin chat" : "Pin chat"}</span>
      </button>

      {chat.muted ? (
        <button
          type="button"
          role="menuitem"
          disabled={busy}
          onClick={() => onUpdate({ muted: false }, "Notifications unmuted")}
        >
          <Icon name="mute" size={18} />
          <span className="grow">Unmute notifications</span>
        </button>
      ) : (
        <div
          className="context-submenu-wrap"
          onMouseEnter={() => setMuteOpen(true)}
          onMouseLeave={() => setMuteOpen(false)}
        >
          <button
            type="button"
            role="menuitem"
            aria-haspopup="menu"
            aria-expanded={muteOpen}
            disabled={busy}
            onClick={() => setMuteOpen(true)}
          >
            <Icon name="mute" size={18} />
            <span className="grow">Mute notifications</span>
            <Icon name="next" size={16} />
          </button>
          {muteOpen && (
            <div
              role="menu"
              aria-label="Mute duration"
              className={"context-submenu " + (flipSub ? "left" : "right")}
            >
              {MUTE_OPTIONS.map((opt) => (
                <button
                  key={opt.value}
                  type="button"
                  role="menuitem"
                  disabled={busy}
                  onClick={() =>
                    onUpdate(
                      { mute_duration: opt.value },
                      `Muted for ${opt.label.toLowerCase()}`,
                    )
                  }
                >
                  {opt.label}
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      <button
        type="button"
        role="menuitem"
        disabled={busy}
        onClick={() =>
          onUpdate(
            { archived: !chat.archived },
            chat.archived ? "Chat unarchived" : "Chat archived",
          )
        }
      >
        <Icon name="archive" size={18} />
        <span className="grow">{chat.archived ? "Unarchive" : "Archive"}</span>
      </button>

      <button type="button" role="menuitem" disabled={busy} onClick={onDelete}>
        <Icon name="trash" size={18} />
        <span className="grow">Delete</span>
      </button>
    </div>
  );
}
