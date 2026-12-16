import { Link as RouterLink, useNavigate, useParams } from "react-router";
import useSWR from "swr";
import Box from "@mui/material/Box";
import LinearProgress from "@mui/material/LinearProgress";
import Paper from "@mui/material/Paper";
import Skeleton from "@mui/material/Skeleton";
import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";
import { Icon } from "@iconify/react";
import PageHeader from "components/common/PageHeader";
import StatusChip from "components/common/StatusChip";
import Tabs from "components/common/Tabs";
import TaskRow, { type TaskRowData } from "components/sections/tasks/TaskRow";

interface WorkflowStarter { i: number; title: string; workflowName: string; desc: string }
interface StartedRow {
  id: string;
  title: string;
  workflowName: string;
  when: string;
  at: string;
  status: "In progress" | "Done";
  pct: number;
}

type View = "todo" | "started" | "done" | "start";
const views: View[] = ["todo", "started", "done", "start"];

const heading: Record<View, [string, string]> = {
  todo: ["Tasks", "Approvals, reviews and forms waiting on you from your organisation’s workflows."],
  started: ["Started by me", "Workflows you started, and where each one is now."],
  done: ["Done", "Tasks you finished in the last 90 days."],
  start: ["Start something", "Start a workflow from a form. You can follow it under Started by me."],
};

const isView = (v: string | undefined): v is View => views.some((x) => x === v);

const EmptyBox = ({ text }: { text: string }): JSX.Element => (
  <Paper elevation={0} sx={{ p: 4, borderRadius: 3, bgcolor: "var(--color-bg2)", textAlign: "center" }}>
    <Icon icon="material-symbols:check-circle-outline-rounded" width={40} />
    <Typography sx={{ mt: 1, color: "text.secondary" }}>{text}</Typography>
  </Paper>
);

const TasksPage = (): JSX.Element => {
  const { view } = useParams<{ view?: string }>();
  const tab: View = isView(view) ? view : "todo";
  const nav = useNavigate();

  const { data: tasks, isLoading: loadingTasks } = useSWR<{ items: TaskRowData[] }>(
    tab === "todo" || tab === "done" ? `/tasks?inbox=${tab}` : null,
  );
  const { data: started, isLoading: loadingStarted } = useSWR<{ items: StartedRow[] }>(
    tab === "started" ? "/tasks?inbox=started" : null,
  );
  const { data: starters } = useSWR<{ items: WorkflowStarter[] }>(tab === "start" ? "/workflows/forms" : null);

  const [title, desc] = heading[tab];
  const rows = tasks?.items ?? [];

  return (
    <Box sx={{ px: { xs: 2.5, md: 5 }, py: { xs: 3, md: 4 }, maxWidth: 960, mx: "auto" }}>
      <PageHeader title={title} description={desc} />
      <Tabs
        value={tab}
        onChange={(v) => void nav(`/tasks/${v}`)}
        items={[
          { value: "todo", label: "To do" },
          { value: "started", label: "Started by me" },
          { value: "done", label: "Done" },
          { value: "start", label: "Start" },
        ]}
      />

      <Stack spacing={1.5} sx={{ mt: 3 }}>
        {(tab === "todo" || tab === "done") && (
          <>
            {loadingTasks && Array.from({ length: 3 }).map((_, i) => (
              <Skeleton key={i} variant="rounded" height={88} />
            ))}
            {!loadingTasks && rows.map((t) => <TaskRow key={t.id} task={t} />)}
            {!loadingTasks && tasks !== undefined && rows.length === 0 && (
              <EmptyBox text={tab === "todo" ? "Nothing waiting on you." : "Nothing finished yet."} />
            )}
          </>
        )}

        {tab === "started" && (
          <>
            {loadingStarted && Array.from({ length: 3 }).map((_, i) => (
              <Skeleton key={i} variant="rounded" height={88} />
            ))}
            {(started?.items ?? []).map((r) => (
              <Paper
                key={r.id}
                elevation={0}
                sx={{ p: 2, borderRadius: 3, border: "1px solid var(--color-line)", bgcolor: "var(--color-surface)" }}
              >
                <Stack direction="row" spacing={1.5} sx={{ alignItems: "center" }}>
                  <Typography sx={{ fontWeight: 600, flex: 1 }}>{r.title}</Typography>
                  <StatusChip tone={r.status === "Done" ? "ok" : "review"} label={r.status} />
                </Stack>
                <Typography variant="caption" sx={{ color: "text.secondary" }}>
                  {r.workflowName} · started {r.when}
                </Typography>
                <LinearProgress variant="determinate" value={r.pct} sx={{ my: 1, borderRadius: 1 }} />
                <Typography variant="caption" sx={{ color: "text.secondary" }}>{r.at}</Typography>
              </Paper>
            ))}
            {started !== undefined && started.items.length === 0 && <EmptyBox text="You have not started any workflows." />}
          </>
        )}

        {tab === "start" && (
          <Box sx={{ display: "grid", gap: 1.5, gridTemplateColumns: { xs: "1fr", sm: "repeat(2, 1fr)" } }}>
            {(starters?.items ?? []).map((s) => (
              <Paper
                key={s.i}
                component={RouterLink}
                to={`/start/${String(s.i)}`}
                elevation={0}
                sx={{
                  p: 2,
                  borderRadius: 3,
                  border: "1px solid var(--color-line)",
                  bgcolor: "var(--color-surface)",
                  textDecoration: "none",
                  color: "var(--color-text)",
                  display: "flex",
                  flexDirection: "column",
                  gap: 1,
                  "&:hover": { borderColor: "var(--color-line2)" },
                }}
              >
                <Stack direction="row" spacing={1.5} sx={{ alignItems: "center" }}>
                  <Box
                    sx={{
                      width: 36,
                      height: 36,
                      borderRadius: 1.5,
                      display: "grid",
                      placeItems: "center",
                      bgcolor: "var(--color-primary-l)",
                      color: "var(--color-primary-t)",
                    }}
                  >
                    <Icon icon="material-symbols:account-tree-outline-rounded" width={20} />
                  </Box>
                  <Typography sx={{ fontWeight: 600, flex: 1 }}>{s.title}</Typography>
                  <Icon icon="material-symbols:chevron-right-rounded" width={20} />
                </Stack>
                <Typography variant="body2" sx={{ color: "text.secondary" }}>{s.desc}</Typography>
              </Paper>
            ))}
          </Box>
        )}
      </Stack>
    </Box>
  );
};

export default TasksPage;
