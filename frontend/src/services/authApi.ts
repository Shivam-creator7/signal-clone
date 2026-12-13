import type { Session, Challenge } from "@/types/auth";
import type { Profile } from "@/types/user";
import { apiRequest, post, remember, clearSession } from "./api";
export { refreshSession } from "./api";
export const register = (phone_number: string) =>
  apiRequest<Challenge>("/auth/register", post({ phone_number }), false);
export const login = (phone_number: string) =>
  apiRequest<Challenge>("/auth/login", post({ phone_number }), false);
export async function verifyOtp(challenge_id: string, otp: string) {
  const session = await apiRequest<Session>(
    "/auth/verify-otp",
    post({ challenge_id, otp }),
    false,
  );
  remember(session);
  return session.user;
}
export const getCurrentUser = () => apiRequest<Profile>("/auth/me");
export async function logout() {
  await apiRequest<void>("/auth/logout", post());
  clearSession();
}
