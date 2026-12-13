import type { Profile } from "./user";
export type Session = {
  user: Profile;
  access_token: string;
  expires_in: number;
};
export type Challenge = {
  challenge_id: string;
  expires_at: string;
  mock: true;
};
