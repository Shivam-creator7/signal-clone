import { useState } from "react";
import { searchUsers } from "@/services/userApi";
import { addContact } from "@/services/contactApi";
import { useToast } from "@/hooks/useToast";
import { useSearch } from "@/hooks/useSearch";
import { reason } from "@/services/api";
import { useWorkspace } from "../layout/AppShell";
import { Search } from "../shared/Search";
import { Dialog } from "../shared/Dialog";
import { ContactList } from "./ContactList";
import { ErrorState, LoadingState, EmptyState } from "../shared/States";
import type { User } from "@/types/user";

export function AddContactDialog({ close }: { close: () => void }) {
  const [query, setQuery] = useState("");
  const result = useSearch(query, searchUsers);
  const { contacts, refresh } = useWorkspace();
  const available = result.items.filter(
    (u) => !contacts.some((c) => c.id === u.id),
  );
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const toast = useToast();
  async function add(user: User) {
    setBusy(true);
    try {
      await addContact(user.id);
      await refresh();
      toast(user.display_name + " added to contacts");
      close();
    } catch (e) {
      setError(reason(e));
      setBusy(false);
    }
  }
  return (
    <Dialog title="Add contact" close={close}>
      <Search
        focus
        value={query}
        set={setQuery}
        placeholder="Search by name or phone number"
      />
      <ErrorState message={error || result.error} />
      {!query.trim() ? (
        <EmptyState>
          Search registered users and select a person to add.
        </EmptyState>
      ) : result.loading ? (
        <LoadingState />
      ) : (
        <ContactList
          users={available}
          busy={busy}
          onSelect={add}
          empty={
            result.items.length
              ? "Already in your contacts."
              : "No matching users."
          }
        />
      )}
    </Dialog>
  );
}
