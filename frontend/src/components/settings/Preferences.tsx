"use client";
import { useSearchParams } from "next/navigation";
import { Suspense } from "react";
import Link from "next/link";
import { useState } from "react";
import { useMe } from "@/hooks/useAuth";
import { useToast } from "@/hooks/useToast";
import { logout } from "@/services/authApi";
import { reason } from "@/services/api";
import { Avatar } from "../shared/Avatar";
import { Icon, type SymbolName } from "../shared/Icon";
import { ConfirmDialog } from "../shared/Dialog";
import { ProfileSettings } from "./ProfileSettings";

const sections = [
  {
    name: "Privacy",
    icon: "info",
    text: "Signal Clone uses a mock verification code. Messages are stored as plain text in SQLite. There is no end-to-end encryption or connection to Signal. Use fictional data only.",
  },
  {
    name: "Notifications",
    icon: "bell",
    text: "In-app notifications appear while Signal Clone is open. Desktop notification preferences are coming soon.",
  },
  {
    name: "Appearance",
    icon: "palette",
    text: "Dark theme is active. Additional appearance options are coming soon.",
  },
];
export function Preferences({ profile = false }: { profile?: boolean }) {
  return (
    <Suspense>
      <PreferencePanel profile={profile} />
    </Suspense>
  );
}
function PreferencePanel({ profile }: { profile: boolean }) {
  const user = useMe();
  const toast = useToast();
  const params = useSearchParams();
  const selection = Math.max(
    0,
    sections.findIndex((s) => s.name.toLowerCase() === params.get("section")),
  );
  const [confirm, ask] = useState(false);
  const current = sections[Math.max(0, selection)];
  return (
    <div
      className={"split prefs " + (profile || selection >= 0 ? "selected" : "")}
    >
      <aside className="sidebar">
        <header>
          <h1>Settings</h1>
        </header>
        <Link href="/profile" className="person" aria-current={profile}>
          <Avatar name={user.display_name} color={user.avatar_url} />
          <div className="min-w-0">
            <strong className="block truncate">{user.display_name}</strong>
            <small>Edit profile</small>
          </div>
        </Link>
        {sections.map(({ name, icon }, i) => (
          <Link
            href={"/settings?section=" + name.toLowerCase()}
            className="action"
            key={name}
            aria-current={!profile && selection === i}
          >
            <Icon name={icon as SymbolName} />
            {name}
          </Link>
        ))}
        <button className="action danger-text" onClick={() => ask(true)}>
          <Icon name="logout" />
          Sign out
        </button>
        {confirm && (
          <ConfirmDialog
            title="Sign out"
            action={() => {
              ask(false);
              logout().catch((e) => toast(reason(e)));
            }}
            close={() => ask(false)}
          >
            Sign out of Signal Clone on this browser?
          </ConfirmDialog>
        )}
      </aside>
      <section className="pane">
        <header className="chat-head">
          <h2>{profile ? "Profile" : current.name}</h2>
        </header>
        <div className="settings-body">
          {profile ? <ProfileSettings /> : <p>{current.text}</p>}
        </div>
      </section>
    </div>
  );
}
