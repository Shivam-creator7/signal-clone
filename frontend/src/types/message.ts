import type { User } from "./user";
export type Counts = { total: number; delivered: number; read: number };
export type Attachment = { name: string; media_type: string; data: string };
export type Draft = {
  client_message_id: string;
  content: string;
  reply_to_id?: string;
  attachment?: Attachment | null;
};
export type Quote = {
  id: string;
  sequence: number;
  sender: User;
  content: string;
  created_at: string;
  conversation_id: string;
};
export type Message = Omit<Draft, "attachment"> & {
  attachment?: Omit<Attachment, "data"> | null;
  reactions?: Record<string, string>;
  reply?: Quote | null;
  id: string;
  sequence: number;
  conversation_id: string;
  sender: User;
  created_at: string;
  edited_at?: string | null;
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
