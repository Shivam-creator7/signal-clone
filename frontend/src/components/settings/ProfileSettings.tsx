"use client";
import { useState } from "react";
import { Avatar, ColorPicker } from "../shared/Avatar";
import { ErrorState } from "../shared/States";
import { useAuth, useMe } from "@/hooks/useAuth";
import { useToast } from "@/hooks/useToast";
import { updateProfile } from "@/services/userApi";
import { reason } from "@/services/api";
import { logout } from "@/services/authApi";

export function ProfileSettings({ setup = false }: { setup?: boolean }) {
  const user = useMe();
  const { setUser } = useAuth();
  const toast = useToast();
  const [name, setName] = useState(user.display_name);
  const [color, setColor] = useState(user.avatar_url || "blue");
  const [about, setAbout] = useState(user.about || "");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  async function save() {
    setBusy(true);
    setError("");
    try {
      const saved = await updateProfile({
        display_name: name,
        avatar_url: color,
        about,
      });
      setUser(saved);
      setName(saved.display_name);
      setAbout(saved.about || "");
      toast("Profile saved");
    } catch (e) {
      setError(reason(e));
    } finally {
      setBusy(false);
    }
  }
  return (
    <form
      className="stack"
      onSubmit={(e) => {
        e.preventDefault();
        void save();
      }}
    >
      <div className="text-center">
        <Avatar name={name} color={color} size={84} />
        <ColorPicker color={color} onChange={setColor} />
        <p className="muted">{user.phone_number}</p>
      </div>
      <label>
        Display name
        <input
          required
          maxLength={80}
          value={name}
          placeholder="Your name"
          onChange={(e) => setName(e.target.value)}
        />
      </label>
      <label>
        About
        <input
          maxLength={200}
          placeholder="A few words about you"
          value={about}
          onChange={(e) => setAbout(e.target.value)}
        />
      </label>
      <ErrorState message={error} />
      <button className="primary" disabled={!name.trim() || busy}>
        {setup ? "Continue" : "Save changes"}
      </button>
      {setup && (
        <button
          type="button"
          className="link"
          onClick={() => logout().catch((e) => setError(reason(e)))}
        >
          Sign out
        </button>
      )}
    </form>
  );
}
