import Box from "@mui/material/Box";
import Paper from "@mui/material/Paper";
import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";
import { Icon } from "@iconify/react";
import StatusChip, { type StatusTone } from "components/common/StatusChip";

export interface ConnectorCardData {
  id: string;
  name: string;
  short: string;
  category: "data" | "documents" | "communication" | "work-tracking" | "custom-mcp";
  status: "connected" | "expired" | "available";
  tone: string;
  desc: string;
  custom?: boolean;
}

const statusTone: Record<ConnectorCardData["status"], StatusTone> = {
  connected: "ok",
  expired: "warn",
  available: "neutral",
};

const statusLabel: Record<ConnectorCardData["status"], string> = {
  connected: "Connected",
  expired: "Needs reconnect",
  available: "Available",
};

export interface ConnectorCardProps {
  connector: ConnectorCardData;
  onOpen: (id: string) => void;
}

const ConnectorCard = ({ connector, onOpen }: ConnectorCardProps): JSX.Element => (
  <Paper
    component="button"
    type="button"
    onClick={() => onOpen(connector.id)}
    elevation={0}
    sx={{
      textAlign: "left",
      p: 2.25,
      borderRadius: 3,
      bgcolor: "var(--color-bg2)",
      border: 0,
      cursor: "pointer",
      display: "flex",
      flexDirection: "column",
      gap: 1,
      "&:hover": { bgcolor: "var(--color-bg3)" },
    }}
  >
    <Stack direction="row" spacing={1.5} alignItems="center">
      <Box
        sx={{
          width: 40,
          height: 40,
          borderRadius: 1.5,
          bgcolor: "var(--color-primary-l)",
          color: "var(--color-primary-t)",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        <Icon icon="material-symbols:extension-outline-rounded" width={22} />
      </Box>
      <Stack sx={{ flex: 1, minWidth: 0 }}>
        <Typography sx={{ fontWeight: 600 }} noWrap>{connector.name}</Typography>
        <Typography variant="caption" sx={{ color: "text.secondary", textTransform: "capitalize" }}>
          {connector.category}
        </Typography>
      </Stack>
      <StatusChip tone={statusTone[connector.status]} label={statusLabel[connector.status]} />
    </Stack>
    <Typography variant="body2" sx={{ color: "text.secondary" }}>{connector.desc}</Typography>
  </Paper>
);

export default ConnectorCard;
