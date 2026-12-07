import { useState } from "react";
import { avatars } from "../content/rounds";
import { Avatar } from "../ui/Avatar";
import { photoToAvatar } from "./photo";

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
