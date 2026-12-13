/* eslint-disable @next/next/no-img-element -- The selected file is previewed directly from local data. */
import { useEffect, useRef, useState } from "react";
import { Icon } from "../shared/Icon";
import { Menu, Unavailable } from "../shared/Menu";
import type { Message, Attachment } from "@/types/message";
import { useToast } from "@/hooks/useToast";
import { useMe } from "@/hooks/useAuth";

const emojis = [
  "😀",
  "😂",
  "🥰",
  "😎",
  "🥳",
  "🤔",
  "😢",
  "❤️",
  "👍",
  "👏",
  "🙏",
  "🎉",
  "✨",
  "🔥",
  "👋",
  "🙌",
  "✔️",
  "😊",
];

export function MessageComposer({
  left,
  send,
  onInput,
  stop,
  reply,
  cancelReply,
  editing,
  cancelEdit,
  saveEdit,
  onEditLast,
}: {
  left?: boolean;
  send: (text: string, attachment?: Attachment) => void;
  onInput: (text: string) => void;
  stop: () => void;
  reply?: Message;
  cancelReply?: () => void;
  editing?: Message;
  cancelEdit?: () => void;
  saveEdit?: (messageId: string, content: string) => Promise<void>;
  onEditLast?: () => void;
}) {
  const me = useMe();
  const toast = useToast();
  const [attachment, setAttachment] = useState<Attachment>();
  const [reading, setReading] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  async function choose(file?: File) {
    if (!file) return;
    if (!file.size || file.size > 1048576) {
      toast("Choose a file between 1 byte and 1 MB.");
      return;
    }
    setReading(true);
    try {
      const bytes = new Uint8Array(await file.arrayBuffer());
      let binary = "";
      for (const byte of bytes) binary += String.fromCharCode(byte);
      const allowed = [
        "image/png",
        "image/jpeg",
        "image/webp",
        "application/pdf",
        "text/plain",
      ];
      setAttachment({
        name: file.name,
        media_type: allowed.includes(file.type)
          ? file.type
          : "application/octet-stream",
        data: btoa(binary),
      });
    } catch {
      toast("Could not read this file. Please try again.");
    } finally {
      setReading(false);
    }
  }
  const [text, set] = useState(editing?.content || "");
  const [savingEdit, setSavingEdit] = useState(false);
  const ref = useRef<HTMLTextAreaElement>(null);
  useEffect(() => {
    if (!editing) return;
    requestAnimationFrame(() => {
      const input = ref.current;
      if (!input) return;
      input.focus();
      input.style.height = "auto";
      input.style.height = input.scrollHeight + "px";
    });
  }, [editing]);
  function sync(input: HTMLTextAreaElement) {
    set(input.value);
    if (!left) onInput(input.value);
    input.style.height = "auto";
    input.style.height = input.scrollHeight + "px";
  }
  function insert(emoji: string) {
    const input = ref.current;
    if (
      !input ||
      input.value.length -
        (input.selectionEnd - input.selectionStart) +
        emoji.length >
        input.maxLength
    )
      return;
    input.setRangeText(emoji, input.selectionStart, input.selectionEnd, "end");
    input.focus();
    sync(input);
  }
  async function submit() {
    if (editing && saveEdit) {
      const trimmed = text.trim();
      if (!trimmed || savingEdit) return;
      setSavingEdit(true);
      try {
        await saveEdit(editing.id, trimmed);
        set("");
        if (ref.current) {
          ref.current.style.height = "auto";
          ref.current.focus();
        }
      } catch (e) {
        toast(e instanceof Error ? e.message : "Could not update message.");
      } finally {
        setSavingEdit(false);
      }
      return;
    }
    if ((!text.trim() && !attachment) || reading) return;
    send(text.trim() || attachment!.name, attachment);
    if (left) return;
    set("");
    setAttachment(undefined);
    stop();
    if (ref.current) {
      ref.current.style.height = "auto";
      ref.current.focus();
    }
  }
  return (
    <>
      {attachment && (
        <div className="attachment-draft">
          {attachment.media_type.startsWith("image/") && (
            <img
              src={`data:${attachment.media_type};base64,${attachment.data}`}
              alt="Selected attachment"
            />
          )}
          <span>{attachment.name}</span>
          <button
            type="button"
            aria-label="Remove attachment"
            onClick={() => setAttachment(undefined)}
          >
            ×
          </button>
        </div>
      )}
      {editing && (
        <div className="reply-draft">
          <div>
            <b>Edit message</b>
            <p>{editing.content}</p>
          </div>
          <button
            type="button"
            aria-label="Cancel edit"
            onClick={() => {
              set("");
              if (ref.current) ref.current.style.height = "auto";
              cancelEdit?.();
            }}
          >
            ×
          </button>
        </div>
      )}
      {!editing && reply && (
        <div className="reply-draft">
          <div>
            <b>
              {reply.sender.id === me.id ? "You" : reply.sender.display_name}
            </b>
            <p>{reply.content}</p>
          </div>
          <button type="button" aria-label="Cancel reply" onClick={cancelReply}>
            ×
          </button>
        </div>
      )}
      <form
        className="composer"
        onSubmit={(e) => {
          e.preventDefault();
          submit();
        }}
      >
        <Menu label="Emoji" icon="smile">
          <div className="emoji-grid">
            {emojis.map((emoji) => (
              <button type="button" key={emoji} onClick={() => insert(emoji)}>
                {emoji}
              </button>
            ))}
          </div>
        </Menu>
        <div className="input-wrap">
          <textarea
            aria-label="Message"
            aria-keyshortcuts="Enter"
            title="Enter to send · Shift+Enter for a new line"
            data-gramm="false"
            data-gramm_editor="false"
            data-enable-grammarly="false"
            ref={ref}
            maxLength={4000}
            placeholder="Message"
            value={text}
            rows={1}
            onKeyDown={(e) => {
              if (e.key === "Escape") {
                if (editing) {
                  set("");
                  if (ref.current) ref.current.style.height = "auto";
                  cancelEdit?.();
                } else {
                  cancelReply?.();
                }
              }
              if (e.key === "ArrowUp" && !text && !editing && !attachment) {
                onEditLast?.();
              }
              if (
                e.key === "Enter" &&
                !e.nativeEvent.isComposing &&
                !e.shiftKey
              ) {
                e.preventDefault();
                void submit();
              }
            }}
            onBlur={stop}
            onChange={(e) => sync(e.currentTarget)}
          />
          {text.length > 3750 && <small>{text.length}/4000</small>}
        </div>
        {text.trim() || attachment ? (
          <button className={attachment ? "send attachment-send" : "send"} aria-label="Send">
            <Icon name="send" size={23} />
          </button>
        ) : (
          <Unavailable name="Voice messages" icon="microphone" size={26} />
        )}
        <input
          hidden
          ref={fileRef}
          type="file"
          aria-label="Choose attachment"
          onChange={(e) => {
            void choose(e.target.files?.[0]);
            e.target.value = "";
          }}
        />
        <button
          type="button"
          className="icon"
          aria-label="Attachments"
          title="Attach a file (up to 1 MB)"
          disabled={reading || left || !!editing}
          onClick={() => fileRef.current?.click()}
        >
          <Icon name="plus" size={28} />
        </button>
        {reading && <span role="status">Preparing file…</span>}
      </form>
    </>
  );
}
