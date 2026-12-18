import type { ReactNode } from "react";
import Box from "@mui/material/Box";
import Stack from "@mui/material/Stack";
import Switch from "@mui/material/Switch";
import Typography from "@mui/material/Typography";
import type { SxProps, Theme } from "@mui/material/styles";

// Building blocks that mirror the reference settings pages: a 20px section heading, 14px-padded
// rows with a bottom rule, segmented controls, 40x24 switches and bordered lists.

export const Section = ({ title, sub, children }: { title: string; sub?: string; children: ReactNode }): JSX.Element => (
  <Stack component="section" spacing="4px">
    <Typography component="h2" sx={{ fontSize: 20, fontWeight: 700, lineHeight: 1.25 }}>{title}</Typography>
    {sub !== undefined && sub !== "" && (
      <Typography sx={{ fontSize: 13, color: "text.secondary", m: "0 0 6px" }}>{sub}</Typography>
    )}
    {children}
  </Stack>
);

export const SetRow = ({ title, sub, children }: { title: string; sub?: string; children?: ReactNode }): JSX.Element => (
  <Box sx={{ display: "flex", alignItems: "center", flexWrap: "wrap", gap: "10px", py: "14px", borderBottom: "1px solid var(--color-line)" }}>
    <Box sx={{ flex: "1 1 260px" }}>
      <Typography component="b" sx={{ display: "block", fontSize: 13, fontWeight: 700 }}>{title}</Typography>
      {sub !== undefined && sub !== "" && <Typography component="span" sx={{ fontSize: 12, color: "text.secondary" }}>{sub}</Typography>}
    </Box>
    {children}
  </Box>
);

export const Seg = ({ options, value, onChange, label }: { options: readonly string[]; value: string; onChange: (v: string) => void; label: string }): JSX.Element => (
  <Box role="group" aria-label={label} sx={{ display: "inline-flex", p: "3px", borderRadius: "10px", bgcolor: "var(--color-bg3)" }}>
    {options.map((o) => (
      <Box
        key={o}
        component="button"
        type="button"
        aria-pressed={o === value}
        onClick={() => { onChange(o); }}
        sx={{
          height: 30, px: "12px", border: 0, borderRadius: "8px", cursor: "pointer", font: "inherit", fontSize: 13,
          bgcolor: o === value ? "var(--color-surface)" : "transparent",
          color: o === value ? "var(--color-text)" : "var(--color-text2)",
          fontWeight: o === value ? 600 : 400,
          boxShadow: o === value ? "var(--shadow-1)" : "none",
        }}
      >
        {o}
      </Box>
    ))}
  </Box>
);

export const switchSx: SxProps<Theme> = {
  width: 40,
  height: 24,
  p: 0,
  "& .MuiSwitch-switchBase": { p: "3px", "&.Mui-checked": { transform: "translateX(16px)", "& + .MuiSwitch-track": { bgcolor: "var(--color-primary)", opacity: 1 } } },
  "& .MuiSwitch-thumb": { width: 18, height: 18, bgcolor: "#fff", boxShadow: "none" },
  "& .MuiSwitch-track": { borderRadius: "12px", bgcolor: "var(--color-line2)", opacity: 1 },
};

export const Toggle = ({ checked, onChange, label, disabled }: { checked: boolean; onChange?: (on: boolean) => void; label: string; disabled?: boolean }): JSX.Element => (
  <Switch
    checked={checked}
    {...(disabled !== undefined && { disabled })}
    sx={switchSx}
    slotProps={{ input: { "aria-label": label } }}
    onChange={(_, on) => { onChange?.(on); }}
  />
);

export const ListBox = ({ children }: { children: ReactNode }): JSX.Element => (
  <Box sx={{ border: "1px solid var(--color-line)", borderRadius: "14px", overflow: "hidden", mt: "6px" }}>{children}</Box>
);

export const ListRow = ({ children }: { children: ReactNode }): JSX.Element => (
  <Box
    sx={{
      display: "flex", alignItems: "center", gap: "14px", px: "18px", py: "14px", borderBottom: "1px solid var(--color-line)",
      "&:last-child": { borderBottom: 0 }, "&:hover": { bgcolor: "var(--color-bg2)" },
    }}
  >
    {children}
  </Box>
);

export const fieldLabelSx = { fontSize: 13, fontWeight: 600, color: "text.primary", display: "block", mb: "6px" } as const;

// `.inp` / `.sel`: 40px high, 8px radius, 14px text, surface fill.
export const inputSx: SxProps<Theme> = {
  "& .MuiOutlinedInput-root": { borderRadius: "8px", fontSize: 14, bgcolor: "var(--color-surface)", "& fieldset": { borderColor: "var(--color-line2)" } },
  "& .MuiOutlinedInput-input": { py: "10px", px: "12px", "&.Mui-disabled": { WebkitTextFillColor: "var(--color-text)" } },
  "& .MuiSelect-select": { py: "10px", px: "12px" },
};

// Bordered 12px table frame with a grey 13px header (same look as the Knowledge/Scheduled tables).
export const tableFrameSx: SxProps<Theme> = {
  border: "1px solid var(--color-line)",
  borderRadius: "12px",
  overflowX: "auto",
  bgcolor: "var(--color-surface)",
  "& th, & td": { padding: "13px 14px", borderBottom: "1px solid var(--color-line)", textAlign: "left", fontSize: 14, color: "var(--color-text)" },
  "& thead th": { bgcolor: "var(--color-bg2)", fontWeight: 600, fontSize: 13, color: "var(--color-text2)", whiteSpace: "nowrap" },
  "& tbody tr:last-child td, & tbody tr:last-child th": { borderBottom: 0 },
  "& tbody th": { fontWeight: 500 },
  "& td.r, & th.r": { textAlign: "right" },
};
