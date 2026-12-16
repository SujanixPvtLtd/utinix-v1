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

export type ToolPolicy = "always" | "ask" | "blocked" | "blockedByAdmin";

export interface ConnectorToolRow {
  tool: string;
  desc: string;
  policy: ToolPolicy;
}

export interface ConnectorDetail {
  id: string;
  name: string;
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
}: ConnectorDetailDrawerProps): JSX.Element => (
  <Drawer anchor="right" open={detail !== null} onClose={onClose}>
    <Box sx={{ width: { xs: "100vw", sm: 540 }, display: "flex", flexDirection: "column", height: "100%" }}>
      <Stack direction="row" alignItems="center" spacing={1.5} sx={{ p: 2.5, borderBottom: "1px solid var(--color-line)" }}>
        <Typography variant="h6" sx={{ flex: 1, fontWeight: 700 }}>{detail?.name ?? "Connector"}</Typography>
        <IconButton onClick={onClose} aria-label="Close">
          <Icon icon="material-symbols:close-rounded" width={20} />
        </IconButton>
      </Stack>
      <Box sx={{ p: 2.5, flex: 1, overflow: "auto" }}>
        {detail !== null && (
          <Stack spacing={3}>
            <Typography variant="body2" sx={{ color: "text.secondary" }}>{detail.desc}</Typography>

            <Stack direction="row" alignItems="center" spacing={1.5}>
              <StatusChip
                tone={detail.status === "connected" ? "ok" : detail.status === "expired" ? "warn" : "neutral"}
                label={detail.status}
              />
              {detail.status === "available" && (
                <Button variant="contained" onClick={onConnect}>Connect</Button>
              )}
              {detail.status === "expired" && (
                <Button variant="contained" onClick={onReconnect}>Reconnect</Button>
              )}
              {detail.status === "connected" && (
                <Button color="error" onClick={onDisconnect}>Disconnect</Button>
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
                    <TableCell>{t.tool}</TableCell>
                    <TableCell>
                      <Typography variant="caption" sx={{ color: "text.secondary" }}>{t.desc}</Typography>
                    </TableCell>
                    <TableCell>
                      <Select
                        size="small"
                        value={t.policy}
                        onChange={(e) => onSetPolicy(t.tool, e.target.value as ToolPolicy)}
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
          </Stack>
        )}
      </Box>
    </Box>
  </Drawer>
);

export default ConnectorDetailDrawer;
