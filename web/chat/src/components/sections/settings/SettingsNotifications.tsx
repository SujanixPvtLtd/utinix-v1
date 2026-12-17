import Checkbox from "@mui/material/Checkbox";
import Paper from "@mui/material/Paper";
import Stack from "@mui/material/Stack";
import Table from "@mui/material/Table";
import TableBody from "@mui/material/TableBody";
import TableCell from "@mui/material/TableCell";
import TableHead from "@mui/material/TableHead";
import TableRow from "@mui/material/TableRow";
import Typography from "@mui/material/Typography";

export type NotificationChannel = "inApp" | "email" | "teams" | "sms";
export interface NotifPrefRow {
  event: string;
  label: string;
  channels: Record<NotificationChannel, boolean>;
}

const channels: { key: NotificationChannel; label: string }[] = [
  { key: "inApp", label: "In-app" },
  { key: "email", label: "Email" },
  { key: "teams", label: "Teams" },
  { key: "sms", label: "SMS" },
];

const SettingsNotifications = ({
  rows,
  onToggle,
}: {
  rows: NotifPrefRow[];
  onToggle: (event: string, channel: NotificationChannel, on: boolean) => void;
}): JSX.Element => (
  <Paper elevation={0} sx={{ p: 0, borderRadius: 3, border: "1px solid var(--color-line)", overflow: "hidden" }}>
    <Stack sx={{ p: 2.5, borderBottom: "1px solid var(--color-line)" }}>
      <Typography variant="subtitle1" sx={{ fontWeight: 700 }}>Notifications</Typography>
      <Typography variant="caption" sx={{ color: "text.secondary" }}>
        Pick which events reach which channel.
      </Typography>
    </Stack>
    <Table size="small">
      <TableHead>
        <TableRow>
          <TableCell>Event</TableCell>
          {channels.map((c) => <TableCell key={c.key} align="center">{c.label}</TableCell>)}
        </TableRow>
      </TableHead>
      <TableBody>
        {rows.map((r) => (
          <TableRow key={r.event}>
            <TableCell>{r.label}</TableCell>
            {channels.map((c) => (
              <TableCell key={c.key} align="center">
                <Checkbox
                  checked={r.channels[c.key]}
                  onChange={(_, on) => { onToggle(r.event, c.key, on); }}
                />
              </TableCell>
            ))}
          </TableRow>
        ))}
      </TableBody>
    </Table>
  </Paper>
);

export default SettingsNotifications;
