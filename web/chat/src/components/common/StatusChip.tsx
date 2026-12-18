import type { ReactElement } from "react";
import Chip from "@mui/material/Chip";

export type StatusTone =
  | "live"
  | "pilot"
  | "draft"
  | "private"
  | "pendingApproval"
  | "held"
  | "rejected"
  | "superseded"
  | "review"
  | "processing"
  | "ok"
  | "warn"
  | "err"
  | "pri"
  | "neutral";

interface ToneSpec {
  bg: string;
  color: string;
}

const toneMap: Record<StatusTone, ToneSpec> = {
  live: { bg: "var(--color-ok-l)", color: "var(--color-ok-t)" },
  pilot: { bg: "var(--color-secondary-l)", color: "var(--color-secondary-t)" },
  draft: { bg: "var(--color-bg3)", color: "var(--color-text2)" },
  private: { bg: "var(--color-bg3)", color: "var(--color-text2)" },
  pendingApproval: { bg: "var(--color-warn-l)", color: "var(--color-warn-t)" },
  held: { bg: "var(--color-warn-l)", color: "var(--color-warn-t)" },
  rejected: { bg: "var(--color-err-l)", color: "var(--color-err-t)" },
  superseded: { bg: "var(--color-bg3)", color: "var(--color-text3)" },
  review: { bg: "var(--color-secondary-l)", color: "var(--color-secondary-t)" },
  processing: { bg: "var(--color-bg3)", color: "var(--color-text2)" },
  ok: { bg: "var(--color-ok-l)", color: "var(--color-ok-t)" },
  warn: { bg: "var(--color-warn-l)", color: "var(--color-warn-t)" },
  err: { bg: "var(--color-err-l)", color: "var(--color-err-t)" },
  pri: { bg: "var(--color-primary-l)", color: "var(--color-primary-t)" },
  neutral: { bg: "var(--color-bg2)", color: "var(--color-text2)" },
};

export interface StatusChipProps {
  tone: StatusTone;
  label: string;
  size?: "small" | "medium";
  icon?: ReactElement;
}

const StatusChip = ({ tone, label, size = "small", icon }: StatusChipProps): JSX.Element => {
  const spec = toneMap[tone];
  return (
    <Chip
      label={label}
      {...(icon !== undefined && { icon })}
      size={size}
      sx={{
        bgcolor: spec.bg,
        color: spec.color,
        fontWeight: 500,
        borderRadius: 999,
        fontSize: 12,
        "& .MuiChip-icon": { fontSize: 14, ml: "8px", mr: "-4px", color: "inherit" },
        height: size === "small" ? 22 : 28,
      }}
    />
  );
};

export default StatusChip;
