import Box from "@mui/material/Box";
import Paper from "@mui/material/Paper";
import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";

export type ConnectorTone = "pri" | "sec" | "ok" | "mut";

export interface ConnectorCardData {
  id: string;
  name: string;
  short: string;
  category: "data" | "documents" | "communication" | "work-tracking" | "custom-mcp";
  status: "connected" | "expired" | "available";
  tone: ConnectorTone;
  desc: string;
  custom?: boolean;
  tools: { tool: string }[];
}

const badgeTone: Record<ConnectorCardData["status"], { bgcolor: string; color: string }> = {
  connected: { bgcolor: "var(--color-ok-l)", color: "var(--color-ok-t)" },
  expired: { bgcolor: "var(--color-warn-l)", color: "var(--color-warn-t)" },
  available: { bgcolor: "var(--color-bg2)", color: "var(--color-text2)" },
};

const statusLabel: Record<ConnectorCardData["status"], string> = {
  connected: "Connected",
  expired: "Sign-in expired",
  available: "Available",
};

export const categoryLabel: Record<ConnectorCardData["category"], string> = {
  data: "Data",
  documents: "Documents",
  communication: "Communication",
  "work-tracking": "Work tracking",
  "custom-mcp": "Custom MCP",
};

const toneColors: Record<ConnectorTone, { bg: string; fg: string }> = {
  pri: { bg: "var(--color-primary-l)", fg: "var(--color-primary-t)" },
  sec: { bg: "var(--color-secondary-l)", fg: "var(--color-secondary-t)" },
  ok: { bg: "var(--color-ok-l)", fg: "var(--color-ok-t)" },
  mut: { bg: "var(--color-bg3)", fg: "var(--color-text2)" },
};

export const ConnectorBadge = ({ short, tone, size = 44 }: { short: string; tone: ConnectorTone; size?: number }): JSX.Element => (
  <Box
    sx={{
      width: size,
      height: size,
      borderRadius: "10px",
      flex: "none",
      display: "grid",
      placeItems: "center",
      fontSize: 10,
      fontWeight: 700,
      bgcolor: toneColors[tone].bg,
      color: toneColors[tone].fg,
    }}
  >
    {short}
  </Box>
);

export interface ConnectorCardProps {
  connector: ConnectorCardData;
  onOpen: (id: string) => void;
}

const ConnectorCard = ({ connector, onOpen }: ConnectorCardProps): JSX.Element => (
  <Paper
    component="button"
    type="button"
    onClick={() => { onOpen(connector.id); }}
    elevation={0}
    sx={{
      textAlign: "left",
      p: 2.25,
      borderRadius: "14px",
      bgcolor: "var(--color-surface)",
      border: "1px solid var(--color-line)",
      color: "var(--color-text)",
      font: "inherit",
      cursor: "pointer",
      display: "flex",
      flexDirection: "column",
      gap: 1.25,
      "&:hover": { borderColor: "var(--color-line2)" },
    }}
  >
    <Stack direction="row" sx={{ alignItems: "center", justifyContent: "space-between" }}>
      <ConnectorBadge short={connector.short} tone={connector.tone} />
      <Box component="span" sx={{ display: "inline-flex", alignItems: "center", fontSize: 12, fontWeight: 500, lineHeight: 1.5, px: "9px", py: "2px", borderRadius: "99px", whiteSpace: "nowrap", ...badgeTone[connector.status] }}>
        {statusLabel[connector.status]}
      </Box>
    </Stack>
    <Typography sx={{ fontWeight: 700, fontSize: 16, lineHeight: 1.5 }}>{connector.name}</Typography>
    <Typography sx={{ color: "var(--color-text2)", flex: 1, fontSize: 13, lineHeight: 1.5 }}>{connector.desc}</Typography>
    <Typography sx={{ color: "var(--color-text3)", fontSize: 12, lineHeight: 1.5 }}>
      {categoryLabel[connector.category]} · {connector.tools.length} tools
      {connector.custom === true ? " · MCP" : ""}
    </Typography>
  </Paper>
);

export default ConnectorCard;
