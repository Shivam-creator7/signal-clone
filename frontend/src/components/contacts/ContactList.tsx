import type { User } from "@/types/user";
import { Avatar } from "../shared/Avatar";
import { Icon } from "../shared/Icon";
import { EmptyState } from "../shared/States";
import { usePresence } from "@/hooks/usePresence";
export function ContactList({
  users,
  onSelect,
  chosen,
  searchRow = false,
  busy,
  empty = "No contacts found.",
}: {
  users: User[];
  onSelect: (user: User) => void;
  chosen?: string[];
  searchRow?: boolean;
  busy?: boolean;
  empty?: string;
}) {
  const { presenceByUser } = usePresence();
  return users.length ? (
    <div>
      {users.map((u) => (
        <button
          type="button"
          className="person"
          key={u.id}
          onClick={() => onSelect(u)}
          disabled={busy}
          aria-pressed={chosen?.includes(u.id)}
        >
          <Avatar
            name={u.display_name}
            color={u.avatar_url}
            size={searchRow ? "row" : 40}
            online={presenceByUser[u.id]?.online}
          />
          <span className="grow min-w-0">
            <b className="block truncate">{u.display_name}</b>
            {u.about && <small className="block truncate">{u.about}</small>}
          </span>
          {chosen && (
            <span className="choice">
              {chosen.includes(u.id) && <Icon name="check" size={16} />}
            </span>
          )}
        </button>
      ))}
    </div>
  ) : (
    <EmptyState>{empty}</EmptyState>
  );
}
