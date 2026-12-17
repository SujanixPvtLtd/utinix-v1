import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Drawer from "@mui/material/Drawer";
import IconButton from "@mui/material/IconButton";
import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";
import { Icon } from "@iconify/react";
import StatusChip from "components/common/StatusChip";

export interface ScheduledRun {
  status: "ok" | "err";
  when: string;
  summary: string;
}

export interface ScheduledDetail {
  id: string;
  name: string;
  sched: string;
  prompt: string;
  on: boolean;
  nextAt: string;
  projectName: string;
  notify: string[];
  runs: ScheduledRun[];
}

export interface ScheduledDrawerProps {
  detail: ScheduledDetail | null;
  onClose: () => void;
  onRunNow: (id: string) => void;
  onEdit: (id: string) => void;
  onDelete: (id: string) => void;
}

const ScheduledDrawer = ({ detail, onClose, onRunNow, onEdit, onDelete }: ScheduledDrawerProps): JSX.Element => (
  <Drawer anchor="right" open={detail !== null} onClose={onClose}>
    <Box sx={{ width: { xs: "100vw", sm: 540 }, display: "flex", flexDirection: "column", height: "100%" }}>
      <Stack direction="row" spacing={1.5} sx={{ alignItems: "center", p: 2.5, borderBottom: "1px solid var(--color-line)" }}>
        <Box sx={{ flex: 1, minWidth: 0 }}>
          <Typography variant="h6" sx={{ fontWeight: 700 }}>{detail?.name ?? "Scheduled task"}</Typography>
          {detail !== null && (
            <Typography variant="caption" sx={{ color: "text.secondary" }}>{detail.sched}</Typography>
          )}
        </Box>
        <IconButton onClick={onClose} aria-label="Close">
          <Icon icon="material-symbols:close-rounded" width={20} />
        </IconButton>
      </Stack>
      <Box sx={{ p: 2.5, flex: 1, overflow: "auto" }}>
        {detail !== null && (
          <Stack spacing={2.5}>
            <Stack direction="row" spacing={1.5} sx={{ alignItems: "center" }}>
              <StatusChip tone={detail.on ? "ok" : "neutral"} label={detail.on ? "Active" : "Paused"} />
              <Typography variant="caption" sx={{ color: "text.secondary" }}>
                Next run: {detail.nextAt}
              </Typography>
            </Stack>
            <Typography variant="subtitle2" sx={{ fontWeight: 700 }}>Prompt</Typography>
            <Box
              sx={{
                p: 2,
                borderRadius: 2,
                bgcolor: "var(--color-bg2)",
                whiteSpace: "pre-wrap",
                fontSize: 14,
              }}
            >
              {detail.prompt}
            </Box>
            <Stack spacing={0.5}>
              {([
                ["Project", detail.projectName],
                ["Deliver to", detail.notify.join(", ")],
              ] as const).map(([k, v]) => (
                <Stack key={k} direction="row" spacing={2}>
                  <Typography variant="body2" sx={{ color: "text.secondary", width: 100 }}>{k}</Typography>
                  <Typography variant="body2">{v}</Typography>
                </Stack>
              ))}
            </Stack>
            <Typography variant="subtitle2" sx={{ fontWeight: 700 }}>Run history</Typography>
            <Stack spacing={1}>
              {detail.runs.map((r, i) => (
                <Stack key={i} direction="row" spacing={1.5} sx={{ alignItems: "center" }}>
                  <StatusChip tone={r.status === "ok" ? "ok" : "err"} label={r.status} />
                  <Stack sx={{ flex: 1 }}>
                    <Typography variant="body2">{r.summary}</Typography>
                    <Typography variant="caption" sx={{ color: "text.secondary" }}>{r.when}</Typography>
                  </Stack>
                </Stack>
              ))}
            </Stack>
          </Stack>
        )}
      </Box>
      {detail !== null && (
        <Stack direction="row" spacing={1} sx={{ p: 2, borderTop: "1px solid var(--color-line)", alignItems: "center" }}>
          <Button
            color="error"
            startIcon={<Icon icon="material-symbols:delete-outline-rounded" width={18} />}
            onClick={() => { onDelete(detail.id); }}
          >
            Delete
          </Button>
          <Box sx={{ flex: 1 }} />
          <Button
            startIcon={<Icon icon="material-symbols:edit-outline-rounded" width={18} />}
            onClick={() => { onEdit(detail.id); }}
          >
            Edit
          </Button>
          <Button
            variant="contained"
            startIcon={<Icon icon="material-symbols:play-arrow-rounded" width={18} />}
            onClick={() => { onRunNow(detail.id); }}
          >
            Run now
          </Button>
        </Stack>
      )}
    </Box>
  </Drawer>
);

export default ScheduledDrawer;
