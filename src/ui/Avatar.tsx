/** An emoji, or a photo stored as a data URL. */
export function Avatar({ avatar, size = "1em" }: { avatar: string; size?: string }) {
  if (avatar.startsWith("data:")) {
    return (
      <img
        className="avatar-img"
        src={avatar}
        alt=""
        style={{ width: size, height: size, borderRadius: "50%", objectFit: "cover" }}
      />
    );
  }
  return <span style={{ fontSize: size, lineHeight: 1 }}>{avatar}</span>;
}
