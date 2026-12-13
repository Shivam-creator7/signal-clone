import type { User, Profile, List } from "@/types/user";
import { apiRequest, patch, search } from "./api";
export const getProfile = () => apiRequest<Profile>("/users/me");
export const getUser = (id: string) => apiRequest<User>("/users/" + id);
export const searchUsers = (q: string, signal?: AbortSignal) =>
  apiRequest<List<User>>("/users/search" + search(q), { signal });
export const updateProfile = (
  info: Partial<Pick<User, "display_name" | "about" | "avatar_url">>,
) => apiRequest<Profile>("/users/me", patch(info));
