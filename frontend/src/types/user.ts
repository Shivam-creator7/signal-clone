export type User = {
  id: string;
  display_name: string;
  avatar_url: string | null;
  about: string | null;
};
export type Profile = User & {
  phone_number: string;
  profile_complete: boolean;
};
export type Contact = { id: string; created_at: string; user: User };
export type List<T> = { items: T[] };
