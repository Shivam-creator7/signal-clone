import Link from "next/link";
import { usePathname } from "next/navigation";
import { Icon } from "../shared/Icon";
import { Unavailable } from "../shared/Menu";
import { useWorkspace } from "./AppShell";
export function NavigationRail() {
  const path = usePathname();
  const { items } = useWorkspace();
  const unread = items.reduce(
    (sum, c) =>
      sum + (c.archived ? 0 : c.unread_count || (c.marked_unread ? 1 : 0)),
    0,
  );
  return (
    <nav aria-label="Main" id="navigation-tabs" className="rail">
      <Link
        className="icon"
        aria-label="Chats"
        title="Chats"
        href="/chats"
        aria-current={path === "/chats" ? "page" : undefined}
      >
        <Icon name="chats" size={23} />
        {unread > 0 && (
          <span className="rail-badge">{unread > 99 ? "99+" : unread}</span>
        )}
      </Link>
      <Unavailable name="Calls" icon="call" size={23} />
      <Unavailable name="Stories" icon="stories" size={25} />
      <div className="grow" />
      <Link
        className="icon"
        aria-label="Settings"
        title="Settings"
        href="/settings"
        aria-current={
          path === "/settings" || path === "/profile" ? "page" : undefined
        }
      >
        <Icon name="settings" size={24} />
      </Link>
    </nav>
  );
}
