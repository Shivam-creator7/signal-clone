import { useRef, useState } from "react";
import { Icon } from "../shared/Icon";
import { Menu, Unavailable } from "../shared/Menu";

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
}: {
  left?: boolean;
  send: (text: string) => void;
  onInput: (text: string) => void;
  stop: () => void;
}) {
  const [text, set] = useState("");
  const ref = useRef<HTMLTextAreaElement>(null);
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
  function submit() {
    if (!text.trim()) return;
    send(text.trim());
    if (left) return;
    set("");
    stop();
    if (ref.current) {
      ref.current.style.height = "auto";
      ref.current.focus();
    }
  }
  return (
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
            if (
              e.key === "Enter" &&
              !e.nativeEvent.isComposing &&
              !e.shiftKey
            ) {
              e.preventDefault();
              submit();
            }
          }}
          onBlur={stop}
          onChange={(e) => sync(e.currentTarget)}
        />
        {text.length > 3750 && <small>{text.length}/4000</small>}
      </div>
      {text.trim() ? (
        <button className="send" aria-label="Send">
          <Icon name="send" size={23} />
        </button>
      ) : (
        <Unavailable name="Voice messages" icon="microphone" size={26} />
      )}
      <Unavailable name="Attachments" icon="plus" size={28} />
    </form>
  );
}
