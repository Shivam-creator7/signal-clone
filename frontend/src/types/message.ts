import type { User } from "./user";
export type Counts = { total: number; delivered: number; read: number };
export type Draft = { client_message_id: string; content: string };
export type Message = Draft & {
  id: string;
  sequence: number;
  conversation_id: string;
  sender: User;
  created_at: string;
  timer?: number;
  message_type: "TEXT";
  status: "SENT" | "DELIVERED" | "READ";
  receipt_counts: Counts;
  can_acknowledge: boolean;
};
export type Pending = Draft & { failed?: string };
export type Page = {
  items: Message[];
  next_before: number | null;
  next_after: number | null;
  has_more: boolean;
};
