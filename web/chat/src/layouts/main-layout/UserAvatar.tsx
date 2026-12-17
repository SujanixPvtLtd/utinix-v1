import Avatar from "@mui/material/Avatar";
import type { UserRef } from "services/api/types";

const initials = (u: UserRef | null): string => {
  if (u === null) return "U";
  if (u.short !== undefined) return u.short;
  return u.name
    .split(" ")
    .map((p) => p.charAt(0))
    .slice(0, 2)
    .join("")
    .toUpperCase();
};

const UserAvatar = ({ user, size = 40 }: { user: UserRef | null; size?: number }): JSX.Element => (
  <Avatar
    alt={user?.name ?? "User"}
    sx={{
      width: size,
      height: size,
      fontSize: Math.round(size * 0.34),
      fontWeight: 700,
      bgcolor: user?.colorBg ?? "var(--color-bg3)",
      color: user?.colorFg ?? "var(--color-text2)",
    }}
  >
    {initials(user)}
  </Avatar>
);

export default UserAvatar;
