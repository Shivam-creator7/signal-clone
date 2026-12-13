import { useState } from "react";
import type { User } from "@/types/user";
import { createGroup } from "@/services/groupApi";
import { reason } from "@/services/api";
import { useWorkspace } from "../layout/AppShell";
import { Avatar, ColorPicker } from "../shared/Avatar";
import { ErrorState } from "../shared/States";
import { Icon } from "../shared/Icon";
import { PanelTitle, MemberPicker, Timer } from "./GroupControls";
export function CreateGroupDialog({ close }: { close: () => void }) {
  const { open, show, receipt } = useWorkspace();
  const [users, set] = useState<User[]>([]),
    [name, setName] = useState(""),
    [color, setColor] = useState("indigo"),
    [timer, setTimer] = useState(0),
    [invite, ask] = useState(true),
    [next, step] = useState(false),
    [editing, edit] = useState(false),
    [error, fail] = useState(""),
    [busy, wait] = useState(false);
  async function create() {
    if (!name.trim() || busy) return;
    wait(true);
    try {
      const group = await createGroup(
        name.trim(),
        users.map((u) => u.id),
        invite,
        color,
        timer,
      );
      open(group);
      close();
      if (invite) receipt(users);
    } catch (e) {
      fail(reason(e));
      wait(false);
    }
  }
  return (
    <>
      <PanelTitle
        title={next ? "Name this group" : "Choose members"}
        back={() => (next ? step(false) : show("chat"))}
      />
      {next ? (
        <div className="group-name">
          <button
            className="photo-edit"
            aria-label="Choose group avatar"
            onClick={() => edit(!editing)}
          >
            <Avatar group name={name} size={120} color={color} />
            <i>
              <Icon name="camera" size={19} />
            </i>
          </button>
          {editing && <ColorPicker color={color} onChange={setColor} />}
          <input
            autoFocus
            placeholder="Group name (required)"
            aria-label="Group name"
            maxLength={80}
            value={name}
            onChange={(e) => setName(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") void create();
            }}
          />
          <div className="flex items-center gap-3 flex-wrap">
            Disappearing messages <Timer value={timer} change={setTimer} />
          </div>
          <label className="invite-check">
            <input
              type="checkbox"
              checked={invite}
              onChange={(e) => ask(e.target.checked)}
            />
            Send invitations instead of adding directly
          </label>
          <h3 className="list-label">Members</h3>
          {users.map((u) => (
            <div key={u.id} className="person">
              <Avatar size={40} name={u.display_name} color={u.avatar_url} />
              {u.display_name}
            </div>
          ))}
        </div>
      ) : (
        <MemberPicker chosen={users} set={set} />
      )}
      <ErrorState
        message={error || (users.length > 50 ? "Choose up to 50 people." : "")}
      />
      <footer>
        <button
          className="step"
          disabled={
            busy || !users.length || users.length > 50 || (next && !name.trim())
          }
          onClick={() => (next ? void create() : step(true))}
        >
          {next ? "Create" : "Next"}
        </button>
      </footer>
    </>
  );
}
