import type { User } from "./user";
export type Member = { user: User; role: "ADMIN" | "MEMBER" };
export type Group = {
  conversation_id: string;
  name: string;
  invited: number;
  timer: number;
  join_key: string | null;
  allow_add: boolean;
  pending: { user: User; request: boolean; mine: boolean }[];
  description: string | null;
  avatar_url: string | null;
};
