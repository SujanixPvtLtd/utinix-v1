import type { SxProps, Theme } from "@mui/material/styles";

// Table chrome shared by the Knowledge, Scheduled and Tasks screens: bordered 12px frame,
// grey 13px header, 11px 14px cells, no border on the last row.
export const tableFrameSx: SxProps<Theme> = {
  border: "1px solid var(--color-line)",
  borderRadius: "12px",
  overflowX: "auto",
  bgcolor: "var(--color-surface)",
  "& table": { borderCollapse: "separate", borderSpacing: 0, fontSize: 14 },
  "& th, & td": { padding: "13px 14px", borderBottom: "1px solid var(--color-line)", textAlign: "left", fontSize: 14, color: "var(--color-text)", lineHeight: 1.5 },
  "& thead th": { bgcolor: "var(--color-bg2)", fontWeight: 600, fontSize: 13, color: "var(--color-text2)", whiteSpace: "nowrap" },
  "& tbody tr:last-child td, & tbody tr:last-child th": { borderBottom: 0 },
  "& tbody th": { fontWeight: 500 },
  "& td.r, & th.r": { textAlign: "right" },
};

// Card surfaces from the reference: `.card` (filled) and `.card.o` (outlined).
export const cardSx = { bgcolor: "var(--color-bg2)", borderRadius: "14px", p: "18px" } as const;
export const cardOutlineSx = { bgcolor: "var(--color-surface)", border: "1px solid var(--color-line)", borderRadius: "14px", p: "18px" } as const;

// 40x24 toggle from the reference (`.sw`): grey track, white 18px thumb, primary when on.
export const refSwitchSx: SxProps<Theme> = {
  width: 40,
  height: 24,
  p: 0,
  "& .MuiSwitch-switchBase": { p: "3px", "&.Mui-checked": { transform: "translateX(16px)", "& + .MuiSwitch-track": { bgcolor: "var(--color-primary)", opacity: 1 } } },
  "& .MuiSwitch-thumb": { width: 18, height: 18, bgcolor: "#fff", boxShadow: "none" },
  "& .MuiSwitch-track": { borderRadius: "12px", bgcolor: "var(--color-mute, var(--color-line2))", opacity: 1 },
};
