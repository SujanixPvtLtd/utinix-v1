import StrokeIcon from "components/common/StrokeIcon";
import { Box, ButtonBase } from "@mui/material";
import type { ReactNode } from "react";
import { Link } from "react-router";

// Small presentational pieces shared by the chat list and the archived list. They follow the
// reference prototype's page chrome (tabs with count badges, callout, pill search, segmented
// control, bordered row list) so both screens stay pixel-aligned with it.

export const Badge = ({ children, sx }: { children: ReactNode; sx?: { bgcolor?: string; color?: string; fontWeight?: number } }): JSX.Element => (
  <Box
    component="span"
    sx={{
        display: "inline-flex",
        alignItems: "center",
        gap: "4px",
        fontSize: 12,
        fontWeight: 500,
        lineHeight: 1.5,
        px: "9px",
        py: "2px",
        borderRadius: "99px",
        bgcolor: "var(--color-bg2)",
        color: "var(--color-text2)",
        whiteSpace: "nowrap",
        ...sx,
      }}
  >
    {children}
  </Box>
);

export const ListTabs = ({
  active,
  activeCount,
  archivedCount,
  to,
}: {
  active: "active" | "archived";
  activeCount: number;
  archivedCount: number;
  to: { active: string; archived: string };
}): JSX.Element => (
  <Box
    component="nav"
    aria-label="Chat lists"
    sx={{ display: "flex", gap: "24px", borderBottom: "1px solid var(--color-line)", overflowX: "auto" }}
  >
    {(
      [
        ["active", "Active", activeCount],
        ["archived", "Archived", archivedCount],
      ] as const
    ).map(([k, label, n]) => (
      <Box
        key={k}
        component={Link}
        to={to[k]}
        aria-current={active === k ? "page" : undefined}
        sx={{
          pb: "12px",
          fontSize: 15,
          whiteSpace: "nowrap",
          textDecoration: "none",
          color: active === k ? "var(--color-primary)" : "var(--color-text2)",
          fontWeight: active === k ? 600 : 400,
          borderBottom: "2px solid",
          borderBottomColor: active === k ? "var(--color-primary)" : "transparent",
          "&:hover": { color: active === k ? "var(--color-primary)" : "var(--color-text)" },
        }}
      >
        {label} <Badge sx={{ fontWeight: 500 }}>{n}</Badge>
      </Box>
    ))}
  </Box>
);

export const Callout = ({
  icon,
  children,
  action,
  tone = "sec",
  top,
}: {
  icon: string;
  children: ReactNode;
  action?: ReactNode;
  tone?: "sec";
  top?: boolean;
}): JSX.Element => (
  <Box
    data-tone={tone}
    sx={{
      borderRadius: "12px",
      p: "12px 14px",
      bgcolor: "var(--color-secondary-l)",
      color: "var(--color-secondary-t)",
      fontSize: 14,
      display: "flex",
      gap: "10px",
      alignItems: top === true ? "flex-start" : "center",
      "& a": { color: "inherit", textDecoration: "none" },
    }}
  >
    <Box component="span" sx={{ display: "inline-flex", mt: top === true ? "3px" : 0 }}><StrokeIcon name={icon} /></Box>
    <Box sx={{ flex: 1, lineHeight: 1.5 }}>{children}</Box>
    {action}
  </Box>
);

export const GhostLink = ({ to, children }: { to: string; children: ReactNode }): JSX.Element => (
  <Box
    component={Link}
    to={to}
    sx={{
      display: "inline-flex",
      alignItems: "center",
      height: 32,
      px: "10px",
      fontSize: 13,
      fontWeight: 500,
      color: "var(--color-text)",
      textDecoration: "none",
      borderRadius: "8px",
      "&:hover": { bgcolor: "var(--color-bg2)" },
    }}
  >
    {children}
  </Box>
);

export const SearchPill = ({
  value,
  onChange,
  placeholder,
  label,
}: {
  value: string;
  onChange: (v: string) => void;
  placeholder: string;
  label: string;
}): JSX.Element => (
  <Box
    component="label"
    sx={{
      flex: "1 1 280px",
      display: "flex",
      alignItems: "center",
      gap: "8px",
      height: 40,
      px: "14px",
      borderRadius: "20px",
      bgcolor: "var(--color-bg3)",
      color: "var(--color-text2)",
      minWidth: 240,
    }}
  >
    <StrokeIcon name="search" />
    <Box
      component="input"
      aria-label={label}
      placeholder={placeholder}
      value={value}
      onChange={(e: React.ChangeEvent<HTMLInputElement>) => {
        onChange(e.target.value);
      }}
      sx={{
        border: 0,
        bgcolor: "transparent",
        outline: "none",
        width: "100%",
        font: "inherit",
        fontSize: "14px",
        color: "var(--color-text)",
        "&::placeholder": { color: "var(--color-text2)", opacity: 1 },
      }}
    />
  </Box>
);

export const Segmented = <T extends string>({
  value,
  items,
  onChange,
  label,
}: {
  value: T;
  items: Array<[T, string]>;
  onChange: (v: T) => void;
  label: string;
}): JSX.Element => (
  <Box
    role="tablist"
    aria-label={label}
    sx={{ display: "inline-flex", p: "3px", borderRadius: "10px", bgcolor: "var(--color-bg3)" }}
  >
    {items.map(([k, l]) => (
      <ButtonBase
        key={k}
        role="tab"
        aria-selected={value === k}
        onClick={() => {
          onChange(k);
        }}
        sx={{
          height: 30,
          px: "12px",
          borderRadius: "8px",
          fontSize: 13,
          fontFamily: "inherit",
          color: value === k ? "var(--color-text)" : "var(--color-text2)",
          fontWeight: value === k ? 600 : 400,
          bgcolor: value === k ? "var(--color-surface)" : "transparent",
          boxShadow: value === k ? "2px 2px 10px rgba(0,0,0,.09), 0 1px 1px rgba(0,0,0,.03)" : "none",
        }}
      >
        {l}
      </ButtonBase>
    ))}
  </Box>
);

export const GroupLabel = ({ children }: { children: ReactNode }): JSX.Element => (
  <Box
    sx={{
      fontSize: 11.5,
      fontWeight: 600,
      color: "var(--color-text3)",
      textTransform: "uppercase",
      letterSpacing: "0.06em",
      lineHeight: 1.5,
    }}
  >
    {children}
  </Box>
);

export const RowList = ({ children }: { children: ReactNode }): JSX.Element => (
  <Box sx={{ border: "1px solid var(--color-line)", borderRadius: "14px", overflow: "hidden" }}>{children}</Box>
);

export const Row = ({ children }: { children: ReactNode }): JSX.Element => (
  <Box
    sx={{
      display: "flex",
      alignItems: "center",
      gap: "14px",
      p: "14px 18px",
      borderBottom: "1px solid var(--color-line)",
      color: "var(--color-text)",
      "&:last-child": { borderBottom: 0 },
      "&:hover": { bgcolor: "var(--color-bg2)" },
    }}
  >
    {children}
  </Box>
);

export const RowCheck = ({
  checked,
  onChange,
  label,
}: {
  checked: boolean;
  onChange: () => void;
  label: string;
}): JSX.Element => (
  <Box
    component="input"
    type="checkbox"
    checked={checked}
    onChange={onChange}
    aria-label={label}
    sx={{ width: 18, height: 18, m: 0, accentColor: "var(--color-primary)", flex: "none" }}
  />
);

/** Reference-style relative time: "20 min ago", "3h ago", "Yesterday", then "Dec 9". */
export const relativeTime = (iso: string, now: number = Date.now()): string => {
  const ms = now - new Date(iso).getTime();
  const min = Math.max(1, Math.round(ms / 60_000));
  if (min < 60) return `${String(min)} min ago`;
  const h = Math.floor(min / 60);
  if (h < 24) return `${String(h)}h ago`;
  const d = new Date(iso);
  const yesterday = new Date(now - 86_400_000);
  if (d.toDateString() === yesterday.toDateString()) return "Yesterday";
  const sameYear = d.getFullYear() === new Date(now).getFullYear();
  return `${d.toLocaleDateString("en-US", { month: "short", day: "numeric" })}${sameYear ? "" : ` ${String(d.getFullYear())}`}`;
};

export const IconBtn = ({
  label,
  icon,
  on,
  onClick,
}: {
  label: string;
  icon: string;
  on?: boolean;
  onClick: (e: React.MouseEvent<HTMLElement>) => void;
}): JSX.Element => (
  <ButtonBase
    aria-label={label}
    onClick={onClick}
    sx={{
      width: 34,
      height: 34,
      borderRadius: "8px",
      color: on === true ? "var(--color-primary)" : "var(--color-text2)",
      "&:hover": { bgcolor: "var(--color-bg2)", color: on === true ? "var(--color-primary)" : "var(--color-text)" },
    }}
  >
    <StrokeIcon name={icon} />
  </ButtonBase>
);
