import { useEffect, useRef, useState } from "react";
import type { Group, Member } from "@/types/group";
import type { User } from "@/types/user";
import type { Conversation } from "@/types/conversation";
import {
  batchMembers,
  removeGroupMember,
  resolveInvite,
  updateGroup,
} from "@/services/groupApi";
import { updateConversationState } from "@/services/conversationApi";
import { useMe } from "@/hooks/useAuth";
import { useToast } from "@/hooks/useToast";
import { useChatSearch } from "@/hooks/useChatSearch";
import { reason } from "@/services/api";
import { useWorkspace } from "../layout/AppShell";
import { Dialog, ConfirmDialog } from "../shared/Dialog";
import { Avatar, ColorPicker } from "../shared/Avatar";
import { Icon } from "../shared/Icon";
import { Search } from "../shared/Search";
import { ErrorState } from "../shared/States";
import { MemberPicker, Timer } from "./GroupControls";

export function GroupDetailsPanel({
  group,
  members,
  chat,
  close,
  changed,
}: {
  group: Group;
  members: Member[];
  chat: Conversation;
  close: () => void;
  changed: () => void;
}) {
  const me = useMe(),
    toast = useToast(),
    search = useChatSearch();
  const { receipt } = useWorkspace();
  const id = group.conversation_id;
  const admin = members.some((m) => m.user.id === me.id && m.role === "ADMIN");
  const [mode, setMode] = useState(""),
    [tab, setTab] = useState("Requests"),
    [name, setName] = useState(group.name),
    [description, describe] = useState(group.description || ""),
    [color, paint] = useState(group.avatar_url || "blue"),
    [invite, ask] = useState(true),
    [chosen, choose] = useState<User[]>([]),
    [query, set] = useState(""),
    [finding, find] = useState(false),
    [error, fail] = useState(""),
    [busy, wait] = useState(false);
  const [confirm, prompt] = useState<{
    label: string;
    body: string;
    action: () => Promise<unknown>;
  }>();
  const panel = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const old = document.activeElement;
    panel.current?.focus();
    return () => {
      if (old instanceof HTMLElement) old.focus();
    };
  }, []);
  // Removing a member also removes the button that opened the dialog.
  useEffect(() => {
    if (!confirm && document.activeElement === document.body)
      panel.current?.focus({ preventScroll: true });
  }, [confirm, members, group.pending]);
  const back = () => {
    fail("");
    setMode("");
    choose([]);
  };
  const edit = () => {
    setName(group.name);
    describe(group.description || "");
    paint(group.avatar_url || "blue");
    setMode("edit");
  };
  const requests = group.pending.filter((p) => p.request),
    invites = group.pending.filter((p) => !p.request);
  async function run(
    action: () => Promise<unknown>,
    notice: string,
    stay = false,
  ) {
    if (busy) return;
    wait(true);
    fail("");
    try {
      await action();
      changed();
      if (!stay) back();
      toast(notice);
    } catch (e) {
      fail(reason(e));
    } finally {
      wait(false);
      prompt(undefined);
    }
  }
  const mute = () =>
    run(
      () =>
        updateConversationState(
          id,
          chat.muted ? { muted: false } : { mute_duration: "always" },
        ),
      chat.muted ? "Notifications on" : "Notifications muted",
    );
  const showInvites = () => {
    setTab(requests.length ? "Requests" : "Invites");
    setMode("pending");
    panel.current?.scrollTo(0, 0);
  };
  return (
    <div
      className="group-sheet"
      role="dialog"
      aria-label="Group details"
      ref={panel}
      tabIndex={-1}
      onKeyDown={(e) => {
        if (e.key === "Escape" && !document.querySelector("dialog[open]")) {
          if (mode) back();
          else close();
        }
      }}
    >
      <div className="sheet-back">
        <button
          className="icon"
          aria-label="Back to conversation"
          onClick={mode ? back : close}
        >
          <Icon name="back" />
        </button>
        {mode === "pending" && <b>Requests &amp; Invites</b>}
      </div>
      <div className="sheet-inner">
        {mode !== "add" && mode !== "edit" && <ErrorState message={error} />}
        {mode === "pending" ? (
          <>
            <div className="segments">
              {["Requests", "Invites"].map((t) => (
                <button
                  key={t}
                  aria-pressed={tab === t}
                  onClick={() => setTab(t)}
                >
                  {t} ({t === "Requests" ? requests.length : invites.length})
                </button>
              ))}
            </div>
            <h3 className="list-label">
              {tab === "Requests" ? "Requests to join" : "Pending invitations"}
            </h3>
            <div className="setting-card">
              {!(tab === "Requests" ? requests : invites).length && (
                <p className="muted p-5 text-center">
                  No pending {tab.toLowerCase()}
                </p>
              )}
              {(tab === "Requests" ? requests : invites).map(
                ({ user, request, mine }) => (
                  <div key={user.id} className="person">
                    <Avatar
                      name={user.display_name}
                      color={user.avatar_url}
                      size={40}
                    />
                    <span className="grow truncate">
                      {user.display_name}
                      {mine && <small className="block">Invited by you</small>}
                    </span>
                    {request && admin && (
                      <button
                        className="link"
                        onClick={() =>
                          run(
                            () => resolveInvite(id, user.id, true),
                            "Request approved",
                            true,
                          )
                        }
                      >
                        Approve
                      </button>
                    )}
                    <button
                      className="icon danger-text"
                      aria-label={
                        (request ? "Decline " : "Revoke ") + user.display_name
                      }
                      onClick={() =>
                        prompt({
                          label: request ? "Decline" : "Revoke",
                          body:
                            (request
                              ? "Decline request from "
                              : "Revoke group invite for ") +
                            user.display_name +
                            "?",
                          action: () => resolveInvite(id, user.id, false),
                        })
                      }
                    >
                      <Icon name="trash" />
                    </button>
                  </div>
                ),
              )}
            </div>
          </>
        ) : (
          <>
            <div className="group-hero">
              <Avatar
                name={group.name}
                color={group.avatar_url}
                group
                size={100}
              />
              <h2>{group.name}</h2>
              {admin ? (
                <button
                  className="muted"
                  aria-label="Edit group"
                  onClick={edit}
                >
                  {group.description || "Add group description…"}
                </button>
              ) : (
                <p className="muted">{group.description}</p>
              )}
              <div className="quick-actions">
                <button disabled title="Coming soon">
                  <i>
                    <Icon name="video" />
                  </i>
                  Video
                </button>
                <button onClick={mute}>
                  <i>
                    <Icon name={chat.muted ? "mute" : "bell"} />
                  </i>
                  {chat.muted ? "Unmute" : "Mute"}
                </button>
                <button
                  onClick={() => {
                    close();
                    search.toggle();
                  }}
                >
                  <i>
                    <Icon name="search" />
                  </i>
                  Search
                </button>
              </div>
            </div>
            <div className="setting-card">
              <div className="person">
                <Icon name="timer" />
                <span className="grow">
                  Disappearing messages
                  <small className="block">
                    New messages disappear after everyone has read them.
                  </small>
                </span>
                <Timer
                  value={group.timer}
                  disabled={!admin || busy}
                  change={(timer) =>
                    run(() => updateGroup(id, { timer }), "Timer updated")
                  }
                />
              </div>
              <button className="action" onClick={() => setMode("palette")}>
                <Icon name="palette" />
                Chat color
                <span className="grow" />
                <i
                  className="swatch"
                  style={{
                    background:
                      localStorage.getItem("chat-color:" + me.id + id) ||
                      "#315efb",
                  }}
                />
              </button>
              <button className="action" onClick={mute}>
                <Icon name="bell" />
                Notifications
                <span className="grow" />
                <small>{chat.muted ? "Muted" : "On"}</small>
              </button>
            </div>
            <div className="flex items-center justify-between my-3">
              <b>
                {members.length} {members.length === 1 ? "member" : "members"}
              </b>
              <button
                aria-label="Search members"
                className="icon"
                onClick={() => {
                  find(!finding);
                  set("");
                }}
              >
                <Icon name="search" />
              </button>
            </div>
            {finding && (
              <Search
                focus
                placeholder="Search members"
                value={query}
                set={set}
              />
            )}
            <div className="setting-card">
              {(admin || group.allow_add) && (
                <button
                  className="action"
                  aria-label="Add members"
                  onClick={() => {
                    ask(true);
                    setMode("add");
                  }}
                >
                  <Icon name="plus" />
                  Add members
                </button>
              )}
              {members
                .filter(({ user }) =>
                  user.display_name
                    .toLowerCase()
                    .includes(query.trim().toLowerCase()),
                )
                .map(({ user, role }) => (
                  <div key={user.id} className="person">
                    <Avatar
                      name={user.display_name}
                      color={user.avatar_url}
                      size={44}
                    />
                    <span className="grow truncate">
                      {user.id === me.id ? "You" : user.display_name}
                    </span>
                    <small>{role === "ADMIN" ? "Admin" : "Member"}</small>
                    {admin && role !== "ADMIN" && (
                      <button
                        className="danger-text"
                        aria-label={"Remove " + user.display_name}
                        onClick={() =>
                          prompt({
                            label: "Remove",
                            body:
                              "Remove " +
                              user.display_name +
                              " from this group?",
                            action: () => removeGroupMember(id, user.id),
                          })
                        }
                      >
                        Remove
                      </button>
                    )}
                  </div>
                ))}
            </div>
            <div className="setting-card">
              {admin && (
                <button className="action" onClick={() => setMode("link")}>
                  <Icon name="arrow" />
                  Group link
                  <span className="grow" />
                  <small>{group.join_key ? "On" : "Off"}</small>
                </button>
              )}
              {(admin || group.pending.length > 0) && (
                <button className="action" onClick={showInvites}>
                  <Icon name="people" />
                  Requests &amp; Invites
                  <span className="grow" />
                  <small>{group.pending.length}</small>
                </button>
              )}
              {admin && (
                <button
                  className="action"
                  onClick={() => setMode("permissions")}
                >
                  <Icon name="settings" />
                  Permissions
                </button>
              )}
            </div>
            <div className="setting-card">
              <button
                className="action danger-text"
                onClick={() =>
                  prompt({
                    label: "Leave group",
                    body: "Leave " + group.name + "?",
                    action: async () => {
                      await removeGroupMember(id, me.id);
                      close();
                    },
                  })
                }
              >
                <Icon name="logout" />
                Leave group
              </button>
            </div>
          </>
        )}
      </div>
      {confirm && (
        <ConfirmDialog
          title={confirm.label}
          close={() => prompt(undefined)}
          action={() => run(confirm.action, "Group updated", true)}
        >
          {confirm.body}
        </ConfirmDialog>
      )}
      {mode === "edit" && (
        <Dialog title="Edit group" close={back}>
          <form
            className="stack"
            onSubmit={(e) => {
              e.preventDefault();
              void run(
                () => updateGroup(id, { name, description, avatar_url: color }),
                "Group updated",
              );
            }}
          >
            <div className="center">
              <Avatar group name={name} color={color} size={80} />
              <ColorPicker color={color} onChange={paint} />
            </div>
            <label>
              Group name
              <input
                required
                maxLength={80}
                value={name}
                onChange={(e) => setName(e.target.value)}
              />
            </label>
            <label>
              Description
              <input
                maxLength={200}
                value={description}
                onChange={(e) => describe(e.target.value)}
              />
            </label>
            <ErrorState message={error} />
            <button className="primary" disabled={!name.trim() || busy}>
              Save changes
            </button>
          </form>
        </Dialog>
      )}
      {mode === "add" && (
        <Dialog title="Add members" close={back}>
          <div className="add-picker">
            <MemberPicker
              chosen={chosen}
              set={choose}
              exclude={[...members, ...group.pending].map((m) => m.user.id)}
            />
            {admin && (
              <label className="invite-check">
                <input
                  type="checkbox"
                  checked={invite}
                  onChange={(e) => ask(e.target.checked)}
                />
                Send invitations instead of adding directly
              </label>
            )}
            <ErrorState message={error} />
            <div className="actions">
              <button className="secondary" onClick={back}>
                Cancel
              </button>
              <button
                className="primary"
                disabled={busy || !chosen.length}
                onClick={() =>
                  run(
                    async () => {
                      await batchMembers(
                        id,
                        chosen.map((u) => u.id),
                        invite,
                      );
                      if (invite) receipt(chosen);
                    },
                    invite ? "Invited" : "Added",
                  )
                }
              >
                Update
              </button>
            </div>
          </div>
        </Dialog>
      )}
      {mode === "permissions" && (
        <Dialog title="Permissions" close={back}>
          <label className="invite-check">
            <input
              type="checkbox"
              checked={group.allow_add}
              onChange={(e) => {
                const allow_add = e.target.checked;
                void run(
                  () => updateGroup(id, { allow_add }),
                  "Permissions updated",
                );
              }}
            />
            Allow members to invite contacts
          </label>
        </Dialog>
      )}
      {mode === "palette" && (
        <Dialog title="Chat color" close={back}>
          <div className="flex gap-3 justify-center">
            {["#315efb", "#6351c7", "#087765", "#b23354", "#8b4e26"].map(
              (c) => (
                <button
                  key={c}
                  className="swatch"
                  aria-label={c}
                  style={{ background: c }}
                  onClick={() => {
                    localStorage.setItem("chat-color:" + me.id + id, c);
                    back();
                    changed();
                  }}
                />
              ),
            )}
          </div>
        </Dialog>
      )}
      {mode === "link" && (
        <Dialog title="Group link" close={back}>
          <p>
            Anyone with this link can request to join. An admin must approve
            each request.
          </p>
          <div className="actions">
            {group.join_key && (
              <button
                className="secondary"
                onClick={() =>
                  navigator.clipboard
                    .writeText(
                      location.origin + "/chats?join=" + group.join_key,
                    )
                    .then(() => toast("Link copied"))
                    .catch(() => toast("Clipboard unavailable"))
                }
              >
                Copy link
              </button>
            )}
            <button
              className="primary"
              onClick={() =>
                run(
                  () => updateGroup(id, { link: !group.join_key }),
                  "Link updated",
                  true,
                )
              }
            >
              {group.join_key ? "Disable link" : "Enable link"}
            </button>
          </div>
        </Dialog>
      )}
    </div>
  );
}
