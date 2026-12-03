import { useState } from "react";
import { avatars } from "../content/rounds";
import { Avatar } from "../ui/Avatar";

/** Reads a photo and shrinks it to a small square data URL, so saves stay small. */
async function photoToAvatar(file: File): Promise<string> {
  const bitmap = await createImageBitmap(file);
  const size = 160;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("No canvas");
  const side = Math.min(bitmap.width, bitmap.height);
  ctx.drawImage(
    bitmap,
    (bitmap.width - side) / 2,
    (bitmap.height - side) / 2,
    side,
    side,
    0,
    0,
    size,
    size,
  );
  return canvas.toDataURL("image/jpeg", 0.8);
}

export function AvatarPicker({
  value,
  onChange,
}: {
  value: string;
  onChange: (avatar: string) => void;
}) {
  return (
    <div className="emoji-grid">
      {avatars.map((a) => (
        <button
          key={a}
          type="button"
          className={value === a ? "on" : ""}
          onClick={() => {
            onChange(a);
          }}
        >
          {a}
        </button>
      ))}
      <label className={`photo ${value.startsWith("data:") ? "on" : ""}`} title="Use a photo">
        {value.startsWith("data:") ? <Avatar avatar={value} size="1.4em" /> : "📷"}
        <input
          type="file"
          accept="image/*"
          hidden
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) void photoToAvatar(file).then(onChange);
          }}
        />
      </label>
    </div>
  );
}

export function ProfileForm({
  initial = { name: "", avatar: avatars[0] ?? "🐀" },
  submitLabel,
  onSubmit,
}: {
  initial?: { name: string; avatar: string };
  submitLabel: string;
  onSubmit: (name: string, avatar: string) => Promise<void>;
}) {
  const [name, setName] = useState(initial.name);
  const [avatar, setAvatar] = useState(initial.avatar);
  const submit = () => {
    if (!name.trim()) return;
    void onSubmit(name.trim(), avatar).then(() => {
      setName("");
    });
  };
  return (
    <div className="form">
      <input
        placeholder="Name"
        value={name}
        onChange={(e) => {
          setName(e.target.value);
        }}
        onKeyDown={(e) => {
          if (e.key === "Enter") submit();
        }}
      />
      <AvatarPicker value={avatar} onChange={setAvatar} />
      <button type="button" className="primary" disabled={!name.trim()} onClick={submit}>
        {submitLabel}
      </button>
    </div>
  );
}
