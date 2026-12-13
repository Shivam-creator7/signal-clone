import type { Conversation } from "@/types/conversation";
import type { Group, Member } from "@/types/group";
import type { List } from "@/types/user";
import { apiRequest, patch, post } from "./api";
export const createGroup = (
  name: string,
  member_ids: string[],
  invite: boolean,
  avatar_url: string,
  timer: number,
) =>
  apiRequest<Conversation>(
    "/groups",
    post({ name, member_ids, invite, avatar_url, timer }),
  );
export const getGroup = (id: string) => apiRequest<Group>("/groups/" + id);
export const getGroupMembers = (id: string) =>
  apiRequest<List<Member>>("/groups/" + id + "/members");
export const updateGroup = (
  id: string,
  data: Partial<
    Pick<Group, "name" | "description" | "avatar_url" | "timer" | "allow_add">
  > & { link?: boolean },
) => apiRequest<Group>("/groups/" + id, patch(data));
export type Invitation = {
  id: string;
  name: string;
  avatar_url: string | null;
};
export const getInvites = (signal?: AbortSignal) =>
  apiRequest<List<Invitation>>("/groups/invitations", { signal });
export const resolveInvite = (cid: string, uid: string, accept: boolean) =>
  apiRequest<void>(
    "/groups/" + cid + "/invitations/" + uid + "?accept=" + accept,
    post({}),
  );
export const batchMembers = (
  id: string,
  member_ids: string[],
  invite: boolean,
) => apiRequest<void>("/groups/" + id + "/batch", post({ member_ids, invite }));
export const requestJoin = (key: string) =>
  apiRequest<void>("/groups/requests", post({ key }));
export const addGroupMember = (id: string, user_id: string) =>
  apiRequest<Member>("/groups/" + id + "/members", post({ user_id }));
export const removeGroupMember = (id: string, user: string) =>
  apiRequest<void>("/groups/" + id + "/members/" + user, { method: "DELETE" });
