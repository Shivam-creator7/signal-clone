"use client";
import { useState } from "react";
import { useWorkspace } from "@/components/layout/AppShell";
import { Icon } from "@/components/shared/Icon";
import { Search } from "@/components/shared/Search";
import { Avatar } from "@/components/shared/Avatar";
import { ConfirmDialog } from "@/components/shared/Dialog";
import { LoadingState, ErrorState } from "@/components/shared/States";
import { ContactList } from "@/components/contacts/ContactList";
import { AddContactDialog } from "@/components/contacts/AddContactDialog";
import { getContacts, removeContact } from "@/services/contactApi";
import { reason } from "@/services/api";
import { useSearch } from "@/hooks/useSearch";
import { useToast } from "@/hooks/useToast";

export default function Contacts() {
  const { contacts, start, refresh, loading, error } = useWorkspace();
  const [query, setQuery] = useState("");
  const [id, select] = useState("");
  const [adding, setAdding] = useState(false);
  const [confirm, ask] = useState(false);
  const result = useSearch(query, getContacts);
  const user = contacts.find((u) => u.id === id);
  const toast = useToast();
  async function remove() {
    ask(false);
    try {
      await removeContact(id);
      select("");
      setQuery("");
      await refresh();
      toast("Contact removed");
    } catch (e) {
      toast(reason(e));
    }
  }
  return (
    <div className={"split " + (user ? "selected" : "")}>
      <aside className="sidebar">
        <header>
          <h1>Contacts</h1>
          <button
            className="icon"
            aria-label="Add contact"
            title="Add contact"
            onClick={() => setAdding(true)}
          >
            <Icon name="plus" size={24} />
          </button>
        </header>
        <div className="mx-3 mb-3">
          <Search value={query} set={setQuery} placeholder="Search contacts" />
        </div>
        <ErrorState message={error || result.error} retry={() => refresh()} />
        <div className="scroll">
          {loading || result.loading ? (
            <LoadingState />
          ) : (
            <ContactList
              users={query.trim() ? result.items.map((c) => c.user) : contacts}
              onSelect={(u) => select(u.id)}
            />
          )}
        </div>
      </aside>
      <section className="pane center">
        {user ? (
          <>
            <button
              className="icon mobile-back"
              onClick={() => select("")}
              aria-label="Back"
            >
              <Icon name="back" />
            </button>
            <Avatar
              name={user.display_name}
              color={user.avatar_url}
              size={88}
            />
            <h2>{user.display_name}</h2>
            <p className="muted">{user.about}</p>
            <button
              className="primary mt-3"
              onClick={() => start(id).catch((e) => toast(reason(e)))}
            >
              Message
            </button>
            <button className="danger-text" onClick={() => ask(true)}>
              Remove contact
            </button>
            {confirm && (
              <ConfirmDialog
                title="Remove contact"
                close={() => ask(false)}
                action={remove}
              >
                Your message history will stay in Chats.
              </ConfirmDialog>
            )}
          </>
        ) : (
          <>
            <Icon name="people" size={40} />
            <h2>Select a contact</h2>
            <button className="link" onClick={() => setAdding(true)}>
              Add contact
            </button>
          </>
        )}
      </section>
      {adding && (
        <AddContactDialog
          close={() => {
            setAdding(false);
            setQuery("");
          }}
        />
      )}
    </div>
  );
}
