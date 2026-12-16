import Button from "@mui/material/Button";
import Paper from "@mui/material/Paper";
import Stack from "@mui/material/Stack";
import Switch from "@mui/material/Switch";
import Table from "@mui/material/Table";
import TableBody from "@mui/material/TableBody";
import TableCell from "@mui/material/TableCell";
import TableHead from "@mui/material/TableHead";
import TableRow from "@mui/material/TableRow";
import StatusChip from "components/common/StatusChip";

export interface AsstTool {
  key: string;
  tool: string;
  system: string;
  action: "read" | "write";
  allowedByIt: boolean;
  on: boolean;
}

export interface AssistantToolsProps {
  tools: AsstTool[];
  onToggle: (key: string, on: boolean) => void;
  onRequestAccess: (key: string) => void;
}

const AssistantTools = ({ tools, onToggle, onRequestAccess }: AssistantToolsProps): JSX.Element => (
  <Paper elevation={0} sx={{ borderRadius: 3, border: "1px solid var(--color-line)", overflow: "hidden" }}>
    <Table size="small">
      <TableHead>
        <TableRow>
          <TableCell>Tool</TableCell>
          <TableCell>System</TableCell>
          <TableCell>Access</TableCell>
          <TableCell>Allowed by IT</TableCell>
          <TableCell align="right">On</TableCell>
        </TableRow>
      </TableHead>
      <TableBody>
        {tools.map((t) => (
          <TableRow key={t.key} hover>
            <TableCell>{t.tool}</TableCell>
            <TableCell>{t.system}</TableCell>
            <TableCell>
              <StatusChip tone={t.action === "read" ? "neutral" : "warn"} label={t.action === "read" ? "Read" : "Write"} />
            </TableCell>
            <TableCell>
              {t.allowedByIt ? (
                <StatusChip tone="ok" label="Allowed" />
              ) : (
                <Stack direction="row" spacing={1} sx={{ alignItems: "center" }}>
                  <StatusChip tone="err" label="Not yet" />
                  <Button size="small" onClick={() => { onRequestAccess(t.key); }}>Request</Button>
                </Stack>
              )}
            </TableCell>
            <TableCell align="right">
              <Switch
                checked={t.on}
                onChange={(_, v) => { onToggle(t.key, v); }}
                disabled={!t.allowedByIt}
              />
            </TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  </Paper>
);

export default AssistantTools;
