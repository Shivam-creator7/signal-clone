import { useState, useEffect } from "react";
import type { User } from "@/types/user";
import { useMe } from "@/hooks/useAuth";
import { useToast } from "@/hooks/useToast";
import { useWorkspace } from "../layout/AppShell";
import { resolveInvite, requestJoin } from "@/services/groupApi";
import { reason } from "@/services/api";
import { Avatar } from "../shared/Avatar";
import { Icon } from "../shared/Icon";
import { Dialog } from "../shared/Dialog";
import { Search } from "../shared/Search";
import { ContactList } from "../contacts/ContactList";
import { useSearch } from "@/hooks/useSearch";
import { getContacts } from "@/services/contactApi";
const presets = [
  [0, "Off"],
  [2419200, "4 weeks"],
  [604800, "1 week"],
  [86400, "1 day"],
  [28800, "8 hours"],
  [3600, "1 hour"],
  [300, "5 minutes"],
  [30, "30 seconds"],
] as const;
export function Timer({
  value,
  change,
  disabled = false,
}: {
  value: number;
  change: (seconds: number) => void;
  disabled?: boolean;
}) {
  const [custom, set] = useState(false);
  return (
    <>
      <select
        aria-label="Disappearing messages"
        className="timer"
        disabled={disabled}
        value={value}
        onChange={(e) =>
          e.target.value === "custom"
            ? set(true)
            : change(Number(e.target.value))
        }
      >
        {presets.map(([s, label]) => (
          <option key={s} value={s}>
            {label}
          </option>
        ))}
        {!presets.some(([s]) => s === value) && (
          <option value={value}>{value}s</option>
        )}
        <option value="custom">Custom time…</option>
      </select>
      {custom && (
        <Dialog title="Custom time" close={() => set(false)}>
          <form
            className="stack"
            onSubmit={(e) => {
              e.preventDefault();
              change(Number(new FormData(e.currentTarget).get("seconds")));
              set(false);
            }}
          >
            <label>
              Seconds
              <input
                type="number"
                name="seconds"
                required
                defaultValue={value || 30}
                min={1}
                max={2419200}
              />
            </label>
            <button className="primary">Set timer</button>
          </form>
        </Dialog>
      )}
    </>
  );
}
export function InviteReceipt({
  users,
  close,
}: {
  users: User[];
  close: () => void;
}) {
  return (
    <Dialog
      title={
        users.length +
        (users.length === 1 ? " invitation sent" : " invitations sent")
      }
      close={close}
    >
      <p className="muted mb-4">
        These contacts have been invited to join. They can only see group
        messages after accepting.
      </p>
      <div className="setting-card">
        {users.map((u) => (
          <div key={u.id} className="person">
            <Avatar name={u.display_name} color={u.avatar_url} size={40} />
            {u.display_name}
          </div>
        ))}
      </div>
      <div className="actions">
        <a
          href="https://support.signal.org/hc/en-us/articles/360007319331-Group-chats"
          target="_blank"
          rel="noreferrer"
          className="secondary"
        >
          Learn more ↗
        </a>
        <button className="primary" onClick={close}>
          OK
        </button>
      </div>
    </Dialog>
  );
}
export function InviteInbox() {
  const { invitations, select, refresh } = useWorkspace();
  const me = useMe();
  const toast = useToast();
  const [key, setKey] = useState("");
  useEffect(() => {
    const token =
      new URLSearchParams(location.search).get("join") ||
      sessionStorage.getItem("pendingGroup");
    if (token) {
      const frame = requestAnimationFrame(() => {
        sessionStorage.removeItem("pendingGroup");
        window.history.replaceState(null, "", "/chats");
        setKey(token);
      });
      return () => cancelAnimationFrame(frame);
    }
  }, []);
  async function answer(cid: string, accept: boolean) {
    try {
      await resolveInvite(cid, me.id, accept);
      await refresh();
      if (accept) select(cid);
      toast(accept ? "Joined group" : "Invitation declined");
    } catch (e) {
      toast(reason(e));
    }
  }
  return (
    <>
      {key && (
        <Dialog title="Request to join group?" close={() => setKey("")}>
          <p>
            An admin must approve your request before you can open this group.
          </p>
          <div className="actions">
            <button className="secondary" onClick={() => setKey("")}>
              Cancel
            </button>
            <button
              className="primary"
              onClick={() =>
                requestJoin(key)
                  .then(() => toast("Request sent"))
                  .catch((e) => toast(reason(e)))
                  .finally(() => setKey(""))
              }
            >
              Request to join
            </button>
          </div>
        </Dialog>
      )}
      {invitations.map((i) => (
        <div className="invite-row" key={i.id}>
          <b>{i.name}</b>
          <small>Group invitation</small>
          <div>
            <button className="link" onClick={() => answer(i.id, true)}>
              Accept
            </button>
            <button className="danger-text" onClick={() => answer(i.id, false)}>
              Decline
            </button>
          </div>
        </div>
      ))}
    </>
  );
}
export function MemberPicker({
  chosen,
  set,
  exclude = [],
}: {
  chosen: User[];
  set: (v: User[]) => void;
  exclude?: string[];
}) {
  const [q, query] = useState("");
  const { contacts } = useWorkspace();
  const result = useSearch(q, getContacts);
  const available = (
    q.trim() ? result.items.map((i) => i.user) : contacts
  ).filter((u) => !exclude.includes(u.id));
  const remove = (u: User) => set(chosen.filter((x) => x.id !== u.id));
  return (
    <>
      <Search placeholder="Name or phone number" value={q} set={query} focus />
      {!!chosen.length && (
        <div className="chips">
          {chosen.map((u) => (
            <button key={u.id} onClick={() => remove(u)}>
              <Avatar name={u.display_name} color={u.avatar_url} size={24} />
              {u.display_name}
              <Icon name="close" size={16} />
            </button>
          ))}
        </div>
      )}
      <h3 className="list-label">Contacts</h3>
      <div className="pick-list">
        <ContactList
          users={available}
          chosen={chosen.map((u) => u.id)}
          empty={
            result.error ||
            (result.loading ? "Searching…" : "No other contacts found.")
          }
          onSelect={(u) =>
            chosen.some((x) => x.id === u.id) ? remove(u) : set([...chosen, u])
          }
        />
      </div>
    </>
  );
}
export function PanelTitle({
  title,
  back,
}: {
  title: string;
  back: () => void;
}) {
  return (
    <header className="panel-title">
      <button className="icon" aria-label="Go back" onClick={back}>
        <Icon name="back" />
      </button>
      <b>{title}</b>
    </header>
  );
}
