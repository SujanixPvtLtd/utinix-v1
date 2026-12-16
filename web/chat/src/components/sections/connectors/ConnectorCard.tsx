import Box from "@mui/material/Box";
import Paper from "@mui/material/Paper";
import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";
import StatusChip, { type StatusTone } from "components/common/StatusChip";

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

const statusTone: Record<ConnectorCardData["status"], StatusTone> = {
  connected: "ok",
  expired: "warn",
  available: "neutral",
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
      borderRadius: 1.5,
      flex: "none",
      display: "grid",
      placeItems: "center",
      fontSize: size > 40 ? 13 : 11,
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
      borderRadius: 3,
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
      <StatusChip tone={statusTone[connector.status]} label={statusLabel[connector.status]} />
    </Stack>
    <Typography sx={{ fontWeight: 700, fontSize: 16 }}>{connector.name}</Typography>
    <Typography variant="body2" sx={{ color: "text.secondary", flex: 1 }}>{connector.desc}</Typography>
    <Typography variant="caption" sx={{ color: "text.disabled" }}>
      {categoryLabel[connector.category]} · {connector.tools.length} tools
      {connector.custom === true ? " · MCP" : ""}
    </Typography>
  </Paper>
);

export default ConnectorCard;
