import type { Contact, List } from "@/types/user";
import { apiRequest, post, search } from "./api";
export const getContacts = (q = "", signal?: AbortSignal) =>
  apiRequest<List<Contact>>("/contacts" + search(q), { signal });
export const addContact = (contact_user_id: string) =>
  apiRequest<Contact>("/contacts", post({ contact_user_id }));
export const removeContact = (id: string) =>
  apiRequest<void>("/contacts/" + id, { method: "DELETE" });
