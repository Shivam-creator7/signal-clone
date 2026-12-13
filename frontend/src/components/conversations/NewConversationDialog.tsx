import { useState } from "react";
import { useWorkspace } from "../layout/AppShell";
import { PanelTitle } from "../groups/GroupControls";
import { Search } from "../shared/Search";
import { ContactList } from "../contacts/ContactList";
import { Avatar } from "../shared/Avatar";
import { Icon } from "../shared/Icon";
import { ErrorState } from "../shared/States";
import { useSearch } from "@/hooks/useSearch";
import { searchUsers } from "@/services/userApi";
import { reason } from "@/services/api";
export function NewConversationDialog({
  close,
  group,
  add,
}: {
  close: () => void;
  group: () => void;
  add: () => void;
}) {
  const { contacts, items, start, select } = useWorkspace();
  const [q, set] = useState(""),
    [mode, find] = useState(""),
    [error, fail] = useState(""),
    [busy, wait] = useState(false);
  const matches = useSearch(q, searchUsers);
  const groups = items.filter(
    (c) =>
      c.type === "GROUP" &&
      c.title.toLowerCase().includes(q.trim().toLowerCase()),
  );
  async function choose(id: string) {
    wait(true);
    try {
      await start(id);
      close();
    } catch (e) {
      fail(reason(e));
      wait(false);
    }
  }
  return (
    <>
      <PanelTitle
        title={mode || "New chat"}
        back={() => (mode ? (find(""), set("")) : close())}
      />
      <Search
        key={mode}
        focus
        value={q}
        set={set}
        placeholder={mode || "Name or phone number"}
      />
      <div className="pick-list">
        {!q && !mode && (
          <>
            <button className="action" onClick={group}>
              <i>
                <Icon name="people" />
              </i>
              New group
            </button>
            <button className="action" onClick={() => find("Find by name")}>
              <i>@</i>Find by name
            </button>
            <button
              className="action"
              onClick={() => find("Find by phone number")}
            >
              <i>#</i>Find by phone number
            </button>
            <button className="action" onClick={add}>
              <i>
                <Icon name="plus" />
              </i>
              Add contact
            </button>
          </>
        )}
        <ErrorState message={error || matches.error} />
        {(!mode || q.trim()) && (
          <>
            <h3 className="list-label">{q ? "People" : "Contacts"}</h3>
            <ContactList
              busy={busy}
              users={q.trim() ? matches.items : contacts}
              empty={matches.loading ? "Searching…" : "No contacts found."}
              onSelect={(u) => choose(u.id)}
            />
          </>
        )}
        {!mode && groups.length > 0 && (
          <>
            <h3 className="list-label">Groups</h3>
            {groups.map((c) => (
              <button
                key={c.id}
                className="person"
                onClick={() => {
                  select(c.id);
                  close();
                }}
              >
                <Avatar name={c.title} color={c.avatar_url} group size={40} />
                <span>
                  {c.title}
                  <small className="block">
                    {c.member_count}{" "}
                    {c.member_count === 1 ? "member" : "members"}
                  </small>
                </span>
              </button>
            ))}
          </>
        )}
      </div>
    </>
  );
}
