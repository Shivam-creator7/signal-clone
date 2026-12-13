import type { Counts, Message } from "./message";
export type LiveEvent = (
  | { event: "ready"; data: { user_id: string } }
  | { event: "invitations.updated" | "groups.changed"; data: object }
  | { event: "presence.pong"; data: object }
  | { event: "error"; data: { message: string } }
  | {
      event: "presence.update";
      data: { user_id: string; online: boolean; last_seen_at: string | null };
    }
  | {
      event: "message.expired";
      data: { conversation_id: string; sequence: number };
    }
  | { event: "message.new"; data: Message }
  | {
      event: "message.updated";
      data: {
        conversation_id: string;
        message_id: string;
        content: string;
        edited_at: string;
      };
    }
  | {
      event: "message.deleted";
      data: { conversation_id: string; sequence: number; message_id: string };
    }
  | {
      event: "message.reactions";
      data: {
        conversation_id: string;
        message_id: string;
        reactions: Record<string, string>;
      };
    }
  | {
      event: "message.status";
      data: {
        conversation_id: string;
        message_id: string;
        recipient_id: string;
        delivered_at: string;
        read_at: string | null;
        receipt_counts: Counts;
      };
    }
  | {
      event: "typing.update";
      data: { conversation_id: string; user_id: string; is_typing: boolean };
    }
  | {
      event: "group.updated" | "conversation.updated" | "group.revoked";
      data: { conversation_id: string };
    }
) & { sent_at: string };
export type Listener = (event: LiveEvent) => void;
