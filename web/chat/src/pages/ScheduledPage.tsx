import { useState } from "react";
import { useParams } from "react-router";
import useSWR from "swr";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Paper from "@mui/material/Paper";
import Switch from "@mui/material/Switch";
import Table from "@mui/material/Table";
import TableBody from "@mui/material/TableBody";
import TableCell from "@mui/material/TableCell";
import TableHead from "@mui/material/TableHead";
import TableRow from "@mui/material/TableRow";
import { Icon } from "@iconify/react";
import PageHeader from "components/common/PageHeader";
import Tabs from "components/common/Tabs";
import StatusChip from "components/common/StatusChip";
import NewScheduledDialog from "components/sections/scheduled/NewScheduledDialog";
import ScheduledDrawer, {
  type ScheduledDetail,
} from "components/sections/scheduled/ScheduledDrawer";

interface ScheduledRow {
  id: string;
  name: string;
  sched: string;
  projectName: string;
  on: boolean;
  nextAt: string;
  lastStatus: "ok" | "err";
}

const ScheduledPage = (): JSX.Element => {
  const { view } = useParams<{ view?: string }>();
  const [tab, setTab] = useState<string>(view ?? "active");
  const [newOpen, setNewOpen] = useState(false);
  const [openId, setOpenId] = useState<string | null>(null);

  const { data, mutate } = useSWR<{ items: ScheduledRow[] }>(`/scheduled?tab=${tab}`);
  const { data: detail } = useSWR<ScheduledDetail>(openId === null ? null : `/scheduled/${openId}`);

  const projects = [{ id: "general", name: "General" }];

  const toggle = async (id: string, on: boolean): Promise<void> => {
    await fetch(`/api/v1/scheduled/${id}:toggle`, {
      method: "POST",
      credentials: "include",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ on }),
    });
    await mutate();
  };

  return (
    <Box sx={{ px: { xs: 2.5, md: 5 }, py: { xs: 3, md: 4 }, maxWidth: 1280, mx: "auto" }}>
      <PageHeader
        title="Scheduled tasks"
        description="Repeat prompts on a schedule and ship the output to a project."
        actions={
          <Button
            variant="contained"
            startIcon={<Icon icon="material-symbols:add-rounded" width={18} />}
            onClick={() => setNewOpen(true)}
          >
            New scheduled task
          </Button>
        }
      />
      <Tabs
        value={tab}
        onChange={setTab}
        items={[
          { value: "active", label: "Active" },
          { value: "paused", label: "Paused" },
        ]}
      />

      <Paper elevation={0} sx={{ mt: 3, borderRadius: 3, border: "1px solid var(--color-line)", overflow: "hidden" }}>
        <Table size="small">
          <TableHead>
            <TableRow>
              <TableCell>Name</TableCell>
              <TableCell>Schedule</TableCell>
              <TableCell>Project</TableCell>
              <TableCell>Last run</TableCell>
              <TableCell>Next</TableCell>
              <TableCell align="right">On</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {(data?.items ?? []).map((r) => (
              <TableRow key={r.id} hover onClick={() => setOpenId(r.id)} sx={{ cursor: "pointer" }}>
                <TableCell>{r.name}</TableCell>
                <TableCell>{r.sched}</TableCell>
                <TableCell>{r.projectName}</TableCell>
                <TableCell><StatusChip tone={r.lastStatus === "ok" ? "ok" : "err"} label={r.lastStatus} /></TableCell>
                <TableCell>{r.nextAt}</TableCell>
                <TableCell align="right" onClick={(e) => e.stopPropagation()}>
                  <Switch checked={r.on} onChange={(_, v) => void toggle(r.id, v)} />
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </Paper>

      <NewScheduledDialog
        open={newOpen}
        onClose={() => setNewOpen(false)}
        projects={projects}
        onCreate={async (v) => {
          await fetch("/api/v1/scheduled", {
            method: "POST",
            credentials: "include",
            headers: { "content-type": "application/json" },
            body: JSON.stringify(v),
          });
          await mutate();
        }}
      />
      <ScheduledDrawer
        detail={detail ?? null}
        onClose={() => setOpenId(null)}
        onRunNow={(id) => {
          void fetch(`/api/v1/scheduled/${id}:runNow`, { method: "POST", credentials: "include" });
        }}
      />
    </Box>
  );
};

export default ScheduledPage;
