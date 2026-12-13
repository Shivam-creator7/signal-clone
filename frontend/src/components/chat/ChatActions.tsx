import { useState } from "react";
import { useMe } from "@/hooks/useAuth";
import { useWorkspace } from "../layout/AppShell";
import { Menu } from "../shared/Menu";
import { Icon } from "../shared/Icon";
import { ConfirmDialog, Dialog } from "../shared/Dialog";
import { Timer } from "../groups/GroupControls";
import type { Conversation } from "@/types/conversation";
import type { Group, Member } from "@/types/group";
import {
  updateConversationState,
  deleteConversation,
  type ConversationStatePatch,
} from "@/services/conversationApi";
import { removeGroupMember, updateGroup } from "@/services/groupApi";
import { useToast } from "@/hooks/useToast";
import { reason } from "@/services/api";
import { MUTE_OPTIONS } from "../conversations/ConversationContextMenu";

export function ChatActions({
  chat,
  group,
  members,
  open,
  changed,
}: {
  chat: Conversation;
  group?: Group;
  members?: Member[];
  open: () => void;
  changed: () => void;
}) {
  const { refresh, select } = useWorkspace(),
    me = useMe(),
    toast = useToast();
  const [mode, set] = useState("");
  const close = () => set("");
  const admin = members?.some((m) => m.user.id === me.id && m.role === "ADMIN");
  const unread = !!chat.unread_count || chat.marked_unread;
  async function run(fn: () => Promise<unknown>, exit = false) {
    try {
      await fn();
      close();
      if (exit) select("");
      else changed();
      await refresh();
    } catch (e) {
      close();
      toast(reason(e));
    }
  }
  const change = (patch: ConversationStatePatch) =>
    run(
      () => updateConversationState(chat.id, patch),
      patch.marked_unread || patch.archived,
    );
  return (
    <>
      <Menu icon="dots" label="Conversation options" align="right">
        {group && admin && (
          <button onClick={() => set("timer")}>
            <Icon name="timer" />
            Disappearing messages
          </button>
        )}
        <button
          onClick={() =>
            chat.muted ? void change({ muted: false }) : set("mute")
          }
        >
          <Icon name="mute" />
          {chat.muted ? "Unmute" : "Mute"} notifications
        </button>
        {!chat.left_at && (
          <button onClick={open}>
            <Icon name="settings" />
            {group ? "Group settings" : "Contact details"}
          </button>
        )}
        <hr />
        <button onClick={() => change({ marked_unread: !unread })}>
          <Icon name="unread" />
          Mark as {unread ? "read" : "unread"}
        </button>
        <button onClick={() => change({ pinned: !chat.pinned })}>
          <Icon name="pin" />
          {chat.pinned ? "Unpin" : "Pin"} chat
        </button>
        <button onClick={() => change({ archived: !chat.archived })}>
          <Icon name="archive" />
          {chat.archived ? "Unarchive" : "Archive"}
        </button>
        <button onClick={() => set("Delete")}>
          <Icon name="trash" />
          Delete
        </button>
        {group && !chat.left_at && (
          <button onClick={() => set("Leave group")}>
            <Icon name="logout" />
            Leave group
          </button>
        )}
        <button onClick={() => select("")}>
          <Icon name="close" />
          Close conversation
        </button>
      </Menu>
      {mode === "timer" && group && (
        <Dialog title="Disappearing messages" close={close}>
          <Timer
            value={group.timer}
            change={(timer) => run(() => updateGroup(chat.id, { timer }))}
          />
        </Dialog>
      )}
      {mode === "mute" && (
        <Dialog title="Mute notifications" close={close}>
          {MUTE_OPTIONS.map((o) => (
            <button
              key={o.value}
              className="action"
              onClick={() => change({ mute_duration: o.value })}
            >
              {o.label}
            </button>
          ))}
        </Dialog>
      )}
      {mode === "Delete" && (
        <ConfirmDialog
          title="Delete"
          close={close}
          action={() => run(() => deleteConversation(chat.id), true)}
        >
          Clear this conversation for your account?
        </ConfirmDialog>
      )}
      {mode === "Leave group" && (
        <ConfirmDialog
          title="Leave group"
          close={close}
          action={() => run(() => removeGroupMember(chat.id, me.id))}
        >
          Leave {chat.title}?
        </ConfirmDialog>
      )}
    </>
  );
}
