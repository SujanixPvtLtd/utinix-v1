import { Avatar } from "@mui/material";

interface Props {
  name: string;
  size?: number;
  bg?: string;
  fg?: string;
}

function initials(name: string): string {
  const parts = name.trim().split(/\s+/);
  const a = parts[0]?.[0] ?? "";
  const b = parts.length > 1 ? parts[parts.length - 1]?.[0] ?? "" : "";
  return (a + b).toUpperCase() || "?";
}

const AvatarBubble = ({ name, size = 32, bg = "var(--color-primary-l)", fg = "var(--color-primary-t)" }: Props): JSX.Element => (
  <Avatar
    sx={{
      width: size,
      height: size,
      fontSize: size <= 24 ? 11 : 12,
      fontWeight: 700,
      bgcolor: bg,
      color: fg,
    }}
  >
    {initials(name)}
  </Avatar>
);

export default AvatarBubble;
