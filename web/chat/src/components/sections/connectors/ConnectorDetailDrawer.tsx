import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Drawer from "@mui/material/Drawer";
import IconButton from "@mui/material/IconButton";
import MenuItem from "@mui/material/MenuItem";
import Select from "@mui/material/Select";
import Stack from "@mui/material/Stack";
import Table from "@mui/material/Table";
import TableBody from "@mui/material/TableBody";
import TableCell from "@mui/material/TableCell";
import TableHead from "@mui/material/TableHead";
import TableRow from "@mui/material/TableRow";
import Typography from "@mui/material/Typography";
import { Icon } from "@iconify/react";
import StatusChip from "components/common/StatusChip";
import {
  categoryLabel,
  ConnectorBadge,
  type ConnectorCardData,
  type ConnectorTone,
} from "components/sections/connectors/ConnectorCard";

export type ToolPolicy = "always" | "ask" | "blocked" | "blockedByAdmin";

export interface ConnectorToolRow {
  tool: string;
  desc: string;
  policy: ToolPolicy;
}

export interface ConnectorDetail {
  id: string;
  name: string;
  short: string;
  tone: ConnectorTone;
  category: ConnectorCardData["category"];
  custom?: boolean;
  status: "connected" | "expired" | "available";
  desc: string;
  tools: ConnectorToolRow[];
}

export interface ConnectorDetailDrawerProps {
  detail: ConnectorDetail | null;
  onClose: () => void;
  onSetPolicy: (tool: string, policy: ToolPolicy) => void;
  onConnect: () => void;
  onDisconnect: () => void;
  onReconnect: () => void;
}

const ConnectorDetailDrawer = ({
  detail,
  onClose,
  onSetPolicy,
  onConnect,
  onDisconnect,
  onReconnect,
}: ConnectorDetailDrawerProps): JSX.Element => {
  const writeAccess =
    detail?.tools.some((t) => t.policy !== "blockedByAdmin" && /create|post|upload|send/.test(t.tool)) === true;
  return (
  <Drawer anchor="right" open={detail !== null} onClose={onClose}>
    <Box sx={{ width: { xs: "100vw", sm: 540 }, display: "flex", flexDirection: "column", height: "100%" }}>
      <Stack direction="row" spacing={1.5} sx={{ alignItems: "center", p: 2.5, borderBottom: "1px solid var(--color-line)" }}>
        {detail !== null && <ConnectorBadge short={detail.short} tone={detail.tone} />}
        <Box sx={{ flex: 1, minWidth: 0 }}>
          <Typography variant="h6" sx={{ fontWeight: 700 }}>{detail?.name ?? "Connector"}</Typography>
          {detail !== null && (
            <Typography variant="caption" sx={{ color: "text.secondary" }}>
              {categoryLabel[detail.category]}
              {detail.custom === true ? " · Custom MCP server" : ""}
            </Typography>
          )}
        </Box>
        <IconButton onClick={onClose} aria-label="Close">
          <Icon icon="material-symbols:close-rounded" width={20} />
        </IconButton>
      </Stack>
      <Box sx={{ p: 2.5, flex: 1, overflow: "auto" }}>
        {detail !== null && (
          <Stack spacing={3}>
            <Typography variant="body2" sx={{ color: "text.secondary" }}>{detail.desc}</Typography>

            <Stack direction="row" spacing={1.5} sx={{ alignItems: "center" }}>
              <StatusChip
                tone={detail.status === "connected" ? "ok" : detail.status === "expired" ? "warn" : "neutral"}
                label={detail.status === "connected" ? "Connected" : detail.status === "expired" ? "Sign-in expired" : "Available"}
              />
              {detail.status === "available" && (
                <Button variant="contained" onClick={onConnect}>Connect</Button>
              )}
              {detail.status === "expired" && (
                <Button variant="contained" onClick={onReconnect}>Reconnect</Button>
              )}
              {detail.status === "connected" && (
                <Button color="error" variant="outlined" onClick={onDisconnect}>Disconnect</Button>
              )}
            </Stack>

            <Table size="small">
              <TableHead>
                <TableRow>
                  <TableCell>Tool</TableCell>
                  <TableCell>What it does</TableCell>
                  <TableCell>Permission</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {detail.tools.map((t) => (
                  <TableRow key={t.tool}>
                    <TableCell><code>{t.tool}</code></TableCell>
                    <TableCell>
                      <Typography variant="caption" sx={{ color: "text.secondary" }}>{t.desc}</Typography>
                    </TableCell>
                    <TableCell>
                      <Select
                        size="small"
                        inputProps={{ "aria-label": `Permission for ${t.tool}` }}
                        value={t.policy}
                        onChange={(e) => { onSetPolicy(t.tool, e.target.value); }}
                        disabled={t.policy === "blockedByAdmin"}
                      >
                        <MenuItem value="always">Always allow</MenuItem>
                        <MenuItem value="ask">Ask each time</MenuItem>
                        <MenuItem value="blocked">Blocked</MenuItem>
                        <MenuItem value="blockedByAdmin" disabled>Blocked by admin</MenuItem>
                      </Select>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>

            <Stack spacing={0.75}>
              <Typography variant="subtitle2" sx={{ fontWeight: 700 }}>Data access</Typography>
              {([
                ["Access level", writeAccess ? "Read, and write with approval" : "Read-only"],
                ["Authentication", "Single sign-on (Azure AD)"],
                ["Available to", detail.custom === true ? "Billing Ops, IT" : "Everyone"],
              ] as const).map(([k, v]) => (
                <Stack key={k} direction="row" spacing={2}>
                  <Typography variant="body2" sx={{ color: "text.secondary", width: 120 }}>{k}</Typography>
                  <Typography variant="body2">{v}</Typography>
                </Stack>
              ))}
            </Stack>
          </Stack>
        )}
      </Box>
    </Box>
  </Drawer>
  );
};

export default ConnectorDetailDrawer;
