"use client";
import { useRef, useState } from "react";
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
  const photoRef = useRef<HTMLInputElement>(null);
  async function choosePhoto(file?: File) {
    if (!file) return;
    if (!["image/png", "image/jpeg", "image/webp"].includes(file.type)) {
      setError("Choose a PNG, JPEG, or WebP image.");
      return;
    }
    if (file.size > 262144) {
      setError("Profile photo must be 256 KB or smaller.");
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        setError("");
        setColor(reader.result);
      }
    };
    reader.readAsDataURL(file);
  }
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
        <div className="flex justify-center gap-3 mt-3">
          <input
            hidden
            ref={photoRef}
            type="file"
            accept="image/png,image/jpeg,image/webp"
            aria-label="Upload profile photo"
            onChange={(e) => {
              void choosePhoto(e.target.files?.[0]);
              e.target.value = "";
            }}
          />
          <button
            type="button"
            className="secondary"
            onClick={() => photoRef.current?.click()}
          >
            Edit photo
          </button>
          {color.startsWith("data:image/") && (
            <button
              type="button"
              className="link"
              onClick={() => setColor("blue")}
            >
              Remove photo
            </button>
          )}
        </div>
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
