import { useState } from "react";
import { useParams } from "react-router";
import useSWR, { mutate } from "swr";
import { useSnackbar } from "notistack";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Dialog from "@mui/material/Dialog";
import DialogActions from "@mui/material/DialogActions";
import DialogContent from "@mui/material/DialogContent";
import DialogTitle from "@mui/material/DialogTitle";
import Stack from "@mui/material/Stack";
import Switch from "@mui/material/Switch";
import Table from "@mui/material/Table";
import TableBody from "@mui/material/TableBody";
import TableCell from "@mui/material/TableCell";
import TableHead from "@mui/material/TableHead";
import TableRow from "@mui/material/TableRow";
import Typography from "@mui/material/Typography";
import { Icon } from "@iconify/react";
import PageHeader from "components/common/PageHeader";
import { refSwitchSx, tableFrameSx } from "components/common/refTable";
import StatusChip from "components/common/StatusChip";
import NewScheduledDialog, {
  type ScheduledFormValues,
} from "components/sections/scheduled/NewScheduledDialog";
import ScheduledDrawer, {
  type ScheduledDetail,
} from "components/sections/scheduled/ScheduledDrawer";
import { axiosInstance } from "services/axios/client";

interface ScheduledRow {
  id: string;
  name: string;
  sched: string;
  projectName: string;
  on: boolean;
  nextAt: string;
  lastStatus: "ok" | "err";
  lastAt: string;
  notify: string[];
}

interface ScheduledFull extends ScheduledDetail {
  repeat: ScheduledFormValues["repeat"];
  time: string;
  projectId: string;
}

const isScheduleKey = (k: unknown): boolean => typeof k === "string" && k.startsWith("/scheduled");

const ScheduledPage = (): JSX.Element => {
  const { view } = useParams<{ view?: string }>();
  const tab = view === "paused" ? "paused" : view === "active" ? "active" : "all";
  const { enqueueSnackbar } = useSnackbar();
  const [dialog, setDialog] = useState<"new" | "edit" | null>(null);
  const [openId, setOpenId] = useState<string | null>(null);
  const [deleteId, setDeleteId] = useState<string | null>(null);

  const { data } = useSWR<{ items: ScheduledRow[] }>(`/scheduled?tab=${tab}`);
  const { data: detail } = useSWR<ScheduledFull>(openId === null ? null : `/scheduled/${openId}`);
  const { data: stats } = useSWR<{ succeededPct: number; runsThisMonth: number; deliveryChannels: number }>("/scheduled/stats");
  const { data: projects } = useSWR<{ items: { id: string; name: string }[] }>("/projects");

  const refresh = async (): Promise<void> => {
    await mutate(isScheduleKey);
  };

  const fail = (e: unknown, fallback: string): void => {
    enqueueSnackbar(e instanceof Error ? e.message : fallback, { variant: "error" });
  };

  const toggle = async (id: string, on: boolean): Promise<void> => {
    try {
      await axiosInstance.post(`/scheduled/${id}:toggle`, { on });
      await refresh();
      enqueueSnackbar(on ? "Task resumed" : "Task paused", { variant: "success" });
    } catch (e: unknown) {
      fail(e, "Could not update the task");
    }
  };

  const runNow = async (id: string): Promise<void> => {
    const name = detail?.name ?? "task";
    enqueueSnackbar(`Running “${name}”…`, { variant: "info" });
    try {
      await axiosInstance.post(`/scheduled/${id}:runNow`);
      await refresh();
      enqueueSnackbar("Run finished – result posted to your delivery channels", { variant: "success" });
    } catch (e: unknown) {
      fail(e, "The run failed");
    }
  };

  const remove = async (): Promise<void> => {
    if (deleteId === null) return;
    try {
      await axiosInstance.delete(`/scheduled/${deleteId}`);
      setDeleteId(null);
      setOpenId(null);
      await refresh();
      enqueueSnackbar("Task deleted", { variant: "success" });
    } catch (e: unknown) {
      fail(e, "Could not delete the task");
    }
  };

  const save = async (v: ScheduledFormValues): Promise<void> => {
    try {
      if (dialog === "edit" && openId !== null) {
        await axiosInstance.patch(`/scheduled/${openId}`, v);
        enqueueSnackbar("Task updated", { variant: "success" });
      } else {
        await axiosInstance.post("/scheduled", v);
        enqueueSnackbar("Task created", { variant: "success" });
      }
      await refresh();
    } catch (e: unknown) {
      fail(e, "Could not save the task");
      throw e;
    }
  };

  const editInitial: ScheduledFormValues | null =
    dialog === "edit" && detail !== undefined
      ? {
          name: detail.name,
          prompt: detail.prompt,
          repeat: detail.repeat,
          time: detail.time,
          projectId: detail.projectId,
          notify: detail.notify,
        }
      : null;

  return (
    <Box sx={{ px: { xs: 2.5, md: 5 }, py: { xs: 3, md: 4 }, maxWidth: 1280, mx: "auto", display: "flex", flexDirection: "column", gap: 3, "& > :first-of-type": { mb: 0 } }}>
      <PageHeader
        title="Scheduled tasks"
        description="Run a prompt automatically and get the result in Teams, email or here."
        actions={
          <Button
            variant="contained"
            startIcon={<Icon icon="material-symbols:add-rounded" width={18} />}
            onClick={() => { setDialog("new"); }}
          >
            New task
          </Button>
        }
      />
      <Box sx={tableFrameSx}>
        <Table size="small" sx={{ tableLayout: "fixed" }}>
          <TableHead>
            <TableRow>
              <TableCell sx={{ width: "32%" }}>Task</TableCell>
              <TableCell sx={{ width: "22%" }}>Schedule</TableCell>
              <TableCell sx={{ width: "16%" }}>Next run</TableCell>
              <TableCell sx={{ width: "20%" }}>Last run</TableCell>
              <TableCell sx={{ width: "10%" }}>Active</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {(data?.items ?? []).map((r) => (
              <TableRow key={r.id} hover onClick={() => { setOpenId(r.id); }} tabIndex={0} role="link" onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); setOpenId(r.id); } }} sx={{ cursor: "pointer" }}>
                <TableCell>
                  <Typography sx={{ fontWeight: 700, fontSize: 14 }}>{r.name}</Typography>
                  <Typography variant="caption" sx={{ color: "text.secondary", display: "block", fontSize: 12 }}>
                    {r.projectName} · {r.notify.join(" + ")}
                  </Typography>
                </TableCell>
                <TableCell>{r.sched}</TableCell>
                <TableCell sx={{ color: "text.secondary" }}>{r.on ? r.nextAt : "Paused"}</TableCell>
                <TableCell>
                  <StatusChip
                    tone={r.lastStatus === "ok" ? "ok" : "err"}
                    label={r.lastStatus === "ok" ? "Succeeded" : "Failed"}
                  />{" "}
                  <Typography component="span" variant="caption" sx={{ color: "text.secondary" }}>{r.lastAt}</Typography>
                </TableCell>
                <TableCell onClick={(e) => { e.stopPropagation(); }}>
                  <Switch
                    sx={refSwitchSx}
                    checked={r.on}
                    slotProps={{ input: { "aria-label": `Active: ${r.name}` } }}
                    onChange={(_, v) => void toggle(r.id, v)}
                  />
                </TableCell>
              </TableRow>
            ))}
            {data !== undefined && data.items.length === 0 && (
              <TableRow>
                <TableCell colSpan={5} sx={{ textAlign: "center", py: 4, color: "text.secondary" }}>
                  {tab === "active" ? "No active scheduled tasks." : tab === "paused" ? "No paused tasks." : "No scheduled tasks yet."}
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </Box>
      {stats !== undefined && (
        <Box sx={{ display: "grid", gap: "16px", gridTemplateColumns: { xs: "1fr", md: "repeat(3, 1fr)" } }}>
          {[
            { tone: "ok", icon: "material-symbols:check-rounded", v: `${String(stats.succeededPct)}%`, l: "Runs succeeded, 30 days" },
            { tone: "secondary", icon: "material-symbols:schedule-outline-rounded", v: String(stats.runsThisMonth), l: "Runs this month" },
            { tone: "primary", icon: "material-symbols:notifications-outline-rounded", v: String(stats.deliveryChannels), l: "Delivery channels" },
          ].map((k) => (
            <Stack key={k.l} direction="row" spacing="14px" sx={{ alignItems: "center", p: "18px", borderRadius: "14px", bgcolor: "var(--color-bg2)" }}>
              <Box sx={{ width: 44, height: 44, borderRadius: "50%", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0, bgcolor: `var(--color-${k.tone}-l)`, color: `var(--color-${k.tone}-t)` }}>
                <Icon icon={k.icon} width={22} />
              </Box>
              <Box>
                <Typography sx={{ fontSize: 24, fontWeight: 700, lineHeight: 1.2 }}>{k.v}</Typography>
                <Typography sx={{ fontSize: 12, color: "text.secondary" }}>{k.l}</Typography>
              </Box>
            </Stack>
          ))}
        </Box>
      )}

      <NewScheduledDialog
        key={dialog ?? "closed"}
        open={dialog !== null && (dialog === "new" || detail !== undefined)}
        onClose={() => { setDialog(null); }}
        projects={projects?.items ?? [{ id: "general", name: "General" }]}
        initial={editInitial}
        onCreate={save}
      />
      <ScheduledDrawer
        detail={detail ?? null}
        onClose={() => { setOpenId(null); }}
        onRunNow={(id) => void runNow(id)}
        onEdit={() => { setDialog("edit"); }}
        onDelete={(id) => { setDeleteId(id); }}
      />
      <Dialog open={deleteId !== null} onClose={() => { setDeleteId(null); }} fullWidth maxWidth="xs">
        <DialogTitle sx={{ fontWeight: 700 }}>Delete scheduled task?</DialogTitle>
        <DialogContent>
          <Typography variant="body2" sx={{ color: "text.secondary" }}>
            It will stop running. Past results stay in your chats.
          </Typography>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => { setDeleteId(null); }}>Cancel</Button>
          <Button color="error" variant="contained" onClick={() => void remove()}>Delete</Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
};

export default ScheduledPage;
