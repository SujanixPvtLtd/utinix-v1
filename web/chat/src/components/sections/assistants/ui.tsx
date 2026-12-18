import type { ElementType, ReactNode } from "react";
import { Icon } from "@iconify/react";
import Box from "@mui/material/Box";
import Button, { type ButtonProps } from "@mui/material/Button";
import type { BoxProps } from "@mui/material/Box";
import Typography from "@mui/material/Typography";
import Drawer from "@mui/material/Drawer";
import IconButton from "@mui/material/IconButton";

// Small presentational pieces shared by the Assistants and Agents screens.
// Sizes follow the product prototype: badge 12px, card radius 14px, KPI icon 44px.

export type BdgTone = "neutral" | "ok" | "warn" | "err" | "pri" | "sec";

const bdgColors: Record<BdgTone, { bg: string; fg: string }> = {
  neutral: { bg: "var(--color-bg2)", fg: "var(--color-text2)" },
  ok: { bg: "var(--color-ok-l)", fg: "var(--color-ok-t)" },
  warn: { bg: "var(--color-warn-l)", fg: "var(--color-warn-t)" },
  err: { bg: "var(--color-err-l)", fg: "var(--color-err-t)" },
  pri: { bg: "var(--color-primary-l)", fg: "var(--color-primary-t)" },
  sec: { bg: "var(--color-secondary-l)", fg: "var(--color-secondary-t)" },
};

export const Bdg = ({
  tone = "neutral",
  icon,
  title,
  children,
}: {
  tone?: BdgTone;
  icon?: string;
  title?: string;
  children: ReactNode;
}): JSX.Element => (
  <Box
    component="span"
    title={title}
    sx={{
      display: "inline-flex",
      alignItems: "center",
      gap: "4px",
      fontSize: 12,
      fontWeight: 500,
      px: "9px",
      py: "2px",
      borderRadius: "99px",
      whiteSpace: "nowrap",
      bgcolor: bdgColors[tone].bg,
      color: bdgColors[tone].fg,
    }}
  >
    {icon !== undefined && <Icon icon={icon} width={14} />}
    {children}
  </Box>
);

export const IconBox = ({
  icon,
  size = 40,
  tone = "pri",
}: {
  icon: string;
  size?: number;
  tone?: "pri" | "sec";
}): JSX.Element => (
  <Box
    sx={{
      width: size,
      height: size,
      borderRadius: "10px",
      flex: "none",
      display: "flex",
      alignItems: "center",
      justifyContent: "center",
      bgcolor: tone === "sec" ? "var(--color-secondary-l)" : "var(--color-primary-l)",
      color: tone === "sec" ? "var(--color-secondary-t)" : "var(--color-primary-t)",
    }}
  >
    <Icon icon={icon} width={size > 36 ? 22 : 18} />
  </Box>
);

/** card.o (outlined, surface) or plain card (filled bg2) */
export const RefCard = ({
  outlined = true,
  sx,
  ...rest
}: BoxProps & { outlined?: boolean; type?: "button"; to?: string }): JSX.Element => (
  <Box
    {...rest}
    sx={[
      {
        borderRadius: "14px",
        p: "18px",
        display: "flex",
        flexDirection: "column",
        gap: "10px",
        bgcolor: outlined ? "var(--color-surface)" : "var(--color-bg2)",
        border: outlined ? "1px solid var(--color-line)" : "none",
      },
      ...(Array.isArray(sx) ? (sx as never[]) : [sx as never]),
    ]}
  />
);

export const Kpi = ({
  icon,
  tone,
  value,
  label,
}: {
  icon: string;
  tone: "pri" | "ok" | "warn" | "sec";
  value: ReactNode;
  label: string;
}): JSX.Element => {
  const c = {
    pri: ["var(--color-primary-l)", "var(--color-primary-t)"],
    ok: ["var(--color-ok-l)", "var(--color-ok-t)"],
    warn: ["var(--color-warn-l)", "var(--color-warn-t)"],
    sec: ["var(--color-secondary-l)", "var(--color-secondary-t)"],
  }[tone];
  return (
    <Box sx={{ display: "flex", gap: "14px", alignItems: "center", p: "18px", borderRadius: "14px", bgcolor: "var(--color-bg2)" }}>
      <Box
        sx={{ width: 44, height: 44, borderRadius: "50%", flex: "none", display: "flex", alignItems: "center", justifyContent: "center", bgcolor: c[0], color: c[1] }}
      >
        <Icon icon={icon} width={22} />
      </Box>
      <Box>
        <Typography sx={{ fontSize: 24, fontWeight: 700, lineHeight: 1.2 }}>{value}</Typography>
        <Typography sx={{ fontSize: 12, color: "text.secondary" }}>{label}</Typography>
      </Box>
    </Box>
  );
};

export const KpiRow = ({ children, min = 200 }: { children: ReactNode; min?: number }): JSX.Element => (
  <Box sx={{ display: "grid", gap: "16px", gridTemplateColumns: `repeat(auto-fit, minmax(${String(min)}px, 1fr))` }}>
    {children}
  </Box>
);

export const Callout = ({
  icon = "material-symbols:info-outline-rounded",
  tone = "sec",
  children,
  action,
}: {
  icon?: string;
  tone?: "sec" | "pri" | "warn";
  children: ReactNode;
  action?: ReactNode;
}): JSX.Element => {
  const c = {
    sec: ["var(--color-secondary-l)", "var(--color-secondary-t)"],
    pri: ["var(--color-primary-l)", "var(--color-primary-t)"],
    warn: ["var(--color-warn-l)", "var(--color-warn-t)"],
  }[tone];
  return (
    <Box sx={{ borderRadius: "12px", p: "12px 14px", bgcolor: c[0], color: c[1], fontSize: 14, display: "flex", gap: "10px", alignItems: action === undefined ? "flex-start" : "center" }}>
      <Icon icon={icon} width={18} style={{ flex: "none", marginTop: action === undefined ? 1 : 0 }} />
      <Box sx={{ flex: 1 }}>{children}</Box>
      {action}
    </Box>
  );
};

/** .page: 24px gap column, 1280 max width */
export const PageShell = ({ children, narrow = false }: { children: ReactNode; narrow?: boolean }): JSX.Element => (
  <Box
    sx={{
      p: { xs: "24px 18px 48px", md: "32px 40px 56px" },
      maxWidth: narrow ? 880 : 1280,
      mx: "auto",
      width: "100%",
      display: "flex",
      flexDirection: "column",
      gap: "24px",
    }}
  >
    {children}
  </Box>
);

export const PHead = ({
  title,
  description,
  children,
}: {
  title: string;
  description?: string;
  children?: ReactNode;
}): JSX.Element => (
  <Box sx={{ display: "flex", justifyContent: "space-between", alignItems: "flex-end", gap: 2, flexWrap: "wrap" }}>
    <Box>
      <Typography component="h1" sx={{ fontSize: 30, fontWeight: 700, lineHeight: 1.25 }}>
        {title}
      </Typography>
      {description !== undefined && (
        <Typography sx={{ m: "6px 0 0", color: "text.secondary", fontSize: 14 }}>{description}</Typography>
      )}
    </Box>
    {children !== undefined && <Box sx={{ display: "flex", alignItems: "center", gap: 1 }}>{children}</Box>}
  </Box>
);

/** Right-hand drawer: 480px, header 18/20, body gap 18, footer buttons right-aligned. */
export const RefDrawer = ({
  open,
  onClose,
  title,
  sub,
  icon,
  footer,
  children,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  sub?: ReactNode;
  icon?: ReactNode;
  footer?: ReactNode;
  children: ReactNode;
}): JSX.Element => (
  <Drawer anchor="right" open={open} onClose={onClose} slotProps={{ paper: { sx: { width: 480, maxWidth: "100vw" } } }}>
    <Box sx={{ display: "flex", alignItems: "center", gap: "12px", p: "18px 20px", borderBottom: "1px solid var(--color-line)" }}>
      {icon}
      <Box sx={{ flex: 1, minWidth: 0 }}>
        <Typography component="h2" sx={{ fontSize: 18, fontWeight: 700, lineHeight: 1.25 }}>
          {title}
        </Typography>
        {sub !== undefined && <Typography sx={{ fontSize: 13, color: "text.secondary" }}>{sub}</Typography>}
      </Box>
      <IconButton onClick={onClose} aria-label="Close">
        <Icon icon="material-symbols:close-rounded" width={20} />
      </IconButton>
    </Box>
    <Box sx={{ p: "20px", overflowY: "auto", display: "flex", flexDirection: "column", gap: "18px", flex: 1 }}>{children}</Box>
    {footer !== undefined && (
      <Box sx={{ p: "14px 20px", borderTop: "1px solid var(--color-line)", display: "flex", gap: 1, justifyContent: "flex-end" }}>
        {footer}
      </Box>
    )}
  </Drawer>
);

/** Field with the label above the control (label 13px/600, hint 12.5px). */
export const Fld = ({
  label,
  htmlFor,
  hint,
  children,
}: {
  label: string;
  htmlFor?: string;
  hint?: string;
  children: ReactNode;
}): JSX.Element => (
  <Box sx={{ display: "flex", flexDirection: "column", gap: "6px" }}>
    <Typography component="label" htmlFor={htmlFor} sx={{ fontSize: 13, fontWeight: 600 }}>
      {label}
    </Typography>
    {hint !== undefined && <Typography sx={{ fontSize: 12.5, color: "var(--color-text3)", mt: "-4px" }}>{hint}</Typography>}
    {children}
  </Box>
);

const personColors: Record<string, [string, string]> = {
  "Priya Sen": ["#CAA174", "#402C18"],
  "Arjun Kumar": ["#4FBAB1", "#17403E"],
  "Rina Mondal": ["#BC5252", "#FDFBFB"],
  "Sourav Das": ["#DCDADA", "#3F3B3B"],
  "Neha Bose": ["#F1E9DE", "#6F4D29"],
  "Imran Sheikh": ["#BAAF50", "#403C17"],
  "Ananya Ghosh": ["#C97499", "#40182A"],
  "Vikram Rao": ["#9F6F3C", "#F1E9DE"],
  "Meera Pillai": ["#3A9E96", "#DAEDEA"],
  "Tapas Dutta": ["#893434", "#F3E2E2"],
};
export const personColor = (name: string): { bg: string; fg: string } => {
  const c = personColors[name] ?? ["var(--color-primary-l)", "var(--color-primary-t)"];
  return { bg: c[0], fg: c[1] };
};

/** .btn.sm: 32px high, 10px padding, 13px text. Spread into `sx` of a small MUI Button. */
export const smBtn = { height: 32, px: "10px", fontSize: 13, fontWeight: 500, borderRadius: "8px", minWidth: 0 } as const;

export const SmBtn = ({
  sx,
  ...rest
}: ButtonProps & { component?: ElementType; to?: string }): JSX.Element => (
  <Button size="small" {...rest} sx={[smBtn, ...(Array.isArray(sx) ? (sx as never[]) : [sx as never])]} />
);
