import Box from "@mui/material/Box";
import Checkbox from "@mui/material/Checkbox";
import Table from "@mui/material/Table";
import TableBody from "@mui/material/TableBody";
import TableCell from "@mui/material/TableCell";
import TableHead from "@mui/material/TableHead";
import TableRow from "@mui/material/TableRow";
import { Section, tableFrameSx } from "components/sections/settings/settingsUi";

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
];

// Each change is saved straight away, so there is no Save button.
const SettingsNotifications = ({
  rows,
  onToggle,
}: {
  rows: NotifPrefRow[];
  onToggle: (event: string, channel: NotificationChannel, on: boolean) => void;
}): JSX.Element => (
  <Section title="Notifications">
    <Box sx={{ ...tableFrameSx, mt: "6px" }}>
      <Table size="small" sx={{ tableLayout: "fixed" }}>
        <TableHead>
          <TableRow>
            <TableCell sx={{ width: "52%" }}>Event</TableCell>
            {channels.map((c) => <TableCell key={c.key} className="r" align="right" sx={{ width: "16%" }}>{c.label}</TableCell>)}
          </TableRow>
        </TableHead>
        <TableBody>
          {rows.map((r) => (
            <TableRow key={r.event}>
              <TableCell component="th" scope="row">{r.label}</TableCell>
              {channels.map((c) => (
                <TableCell key={c.key} align="right" sx={{ py: "5px" }}>
                  <Checkbox
                    size="small"
                    checked={r.channels[c.key]}
                    slotProps={{ input: { "aria-label": `${r.label} – ${c.label}` } }}
                    onChange={(_, on) => { onToggle(r.event, c.key, on); }}
                  />
                </TableCell>
              ))}
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </Box>
  </Section>
);

export default SettingsNotifications;
