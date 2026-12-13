import type { Conversation } from "@/types/conversation";
import type { List } from "@/types/user";
import type { Draft, Message, Page } from "@/types/message";
import { apiRequest, patch, post, search } from "./api";
const root = "/conversations";
export const getConversations = (q = "", signal?: AbortSignal) =>
  apiRequest<List<Conversation>>(root + search(q), { signal });
export const getConversation = (id: string) =>
  apiRequest<Conversation>(root + "/" + id);
export const createDirectConversation = (user_id: string) =>
  apiRequest<Conversation>(root + "/direct", post({ user_id }));
export function getMessages(
  id: string,
  cursor: { after?: number; before?: number; limit?: number } = {},
  signal?: AbortSignal,
) {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(cursor))
    params.set(key, String(value));
  return apiRequest<Page>(root + "/" + id + "/messages?" + params, { signal });
}
export const sendMessage = (id: string, draft: Draft) =>
  apiRequest<Message>(root + "/" + id + "/messages", post(draft));
export const markConversationRead = (id: string, through_message_id: string) =>
  apiRequest<void>(root + "/" + id + "/read", post({ through_message_id }));
export const acknowledgeDelivered = (id: string, message_ids: string[]) =>
  apiRequest<void>(root + "/" + id + "/delivered", post({ message_ids }));
export type MuteDuration = "1h" | "8h" | "24h" | "7d" | "always";
export type ConversationStatePatch = {
  marked_unread?: boolean;
  pinned?: boolean;
  muted?: boolean;
  mute_duration?: MuteDuration;
  archived?: boolean;
};
export const updateConversationState = (
  id: string,
  state: ConversationStatePatch,
) => apiRequest<Conversation>(root + "/" + id + "/state", patch(state));
export const deleteConversation = (id: string) =>
  apiRequest<void>(root + "/" + id, { method: "DELETE" });
export const editMessage = (id: string, messageId: string, content: string) =>
  apiRequest<{
    conversation_id: string;
    message_id: string;
    content: string;
    edited_at: string;
  }>(`${root}/${id}/messages/${messageId}`, patch({ content }));
export const deleteMessage = (
  id: string,
  messageId: string,
  scope: "me" | "everyone",
) =>
  apiRequest<void>(`${root}/${id}/messages/${messageId}?scope=${scope}`, {
    method: "DELETE",
  });
