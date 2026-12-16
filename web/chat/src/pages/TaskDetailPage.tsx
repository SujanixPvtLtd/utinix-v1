import { useState } from "react";
import { useNavigate, useParams } from "react-router";
import useSWR, { mutate } from "swr";
import { useSnackbar } from "notistack";
import Alert from "@mui/material/Alert";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Paper from "@mui/material/Paper";
import Skeleton from "@mui/material/Skeleton";
import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";
import { Icon } from "@iconify/react";
import PageHeader from "components/common/PageHeader";
import StatusChip from "components/common/StatusChip";
import TaskStepperBar, { type WorkflowStep } from "components/sections/tasks/TaskStepperBar";
import TaskDecisionBar, { type TaskDecisionKind } from "components/sections/tasks/TaskDecisionBar";
import { taskLabel, taskTone } from "components/sections/tasks/TaskRow";
import { decide as postDecision } from "services/api/tasks";

interface TaskDetail {
  id: string;
  title: string;
  workflowName: string;
  runId: string;
  kind: "approval" | "input";
  from: string;
  dueAt: string;
  dueSoon?: boolean;
  status: "todo" | "done";
  doneNote?: string;
  summary: string;
  facts: [string, string][];
  checks: [string, string][];
  sampleTitle?: string;
  sampleText?: string;
  choices?: string[];
  secondApprover?: string;
  steps: WorkflowStep[];
}

const cardSx = {
  p: 3,
  borderRadius: 3,
  border: "1px solid var(--color-line)",
  bgcolor: "var(--color-surface)",
} as const;

const TaskDetailPage = (): JSX.Element => {
  const { id = "" } = useParams<{ id: string }>();
  const { data, isLoading, error } = useSWR<TaskDetail, Error>(id === "" ? null : `/tasks/${id}`);
  const { enqueueSnackbar } = useSnackbar();
  const nav = useNavigate();
  const [busy, setBusy] = useState(false);

  const decide = async (kind: TaskDecisionKind, comment: string, choice?: string): Promise<void> => {
    setBusy(true);
    try {
      await postDecision(id, {
        decision: kind,
        ...(comment === "" ? {} : { comment }),
        ...(choice === undefined ? {} : { choice }),
      });
      await mutate((k: unknown) => typeof k === "string" && k.startsWith("/tasks"));
      enqueueSnackbar(kind === "submit" ? "Sent on · routed to the right section" : "Decision recorded in the workflow", {
        variant: "success",
      });
      void nav("/tasks/todo");
    } catch (e: unknown) {
      enqueueSnackbar(e instanceof Error ? e.message : "Could not record the decision", { variant: "error" });
    } finally {
      setBusy(false);
    }
  };

  return (
    <Box sx={{ px: { xs: 2.5, md: 5 }, py: { xs: 3, md: 4 }, maxWidth: 1080, mx: "auto" }}>
      <PageHeader
        title={data?.title ?? "Task"}
        description={data === undefined ? undefined : `${data.workflowName} · ${data.from} · ${data.runId}`}
        actions={
          data !== undefined && (
            <>
              <StatusChip tone={taskTone(data.status, data.dueSoon)} label={taskLabel(data.status, data.dueSoon)} />
              {data.status === "todo" && (
                <Typography variant="body2" sx={{ color: "text.secondary" }}>Due {data.dueAt}</Typography>
              )}
            </>
          )
        }
      />
      {isLoading && <Skeleton variant="rounded" height={240} />}
      {error !== undefined && !isLoading && data === undefined && (
        <Alert severity="error">This task could not be found.</Alert>
      )}
      {data !== undefined && (
        <Stack spacing={3}>
          {data.steps.length > 0 && (
            <Paper elevation={0} sx={{ p: 2.5, borderRadius: 3, bgcolor: "var(--color-bg2)" }}>
              <TaskStepperBar steps={data.steps} />
            </Paper>
          )}

          <Box
            sx={{
              display: "grid",
              gap: 3,
              gridTemplateColumns: { xs: "1fr", md: "minmax(0, 1fr) 320px" },
              alignItems: "start",
            }}
          >
            <Stack spacing={2}>
              <Paper elevation={0} sx={cardSx}>
                <Typography variant="subtitle1" sx={{ fontWeight: 700, mb: 1 }}>What this is</Typography>
                <Typography variant="body2" sx={{ color: "text.secondary" }}>{data.summary}</Typography>
                {data.facts.length > 0 && (
                  <Box sx={{ display: "grid", gridTemplateColumns: "140px 1fr", gap: 1, mt: 2 }}>
                    {data.facts.map(([k, v]) => (
                      <Box key={k} sx={{ display: "contents" }}>
                        <Typography variant="body2" sx={{ color: "text.secondary" }}>{k}</Typography>
                        <Typography variant="body2" sx={{ fontWeight: 500 }}>{v}</Typography>
                      </Box>
                    ))}
                  </Box>
                )}
              </Paper>

              {data.sampleText !== undefined && (
                <Paper elevation={0} sx={cardSx}>
                  <Stack direction="row" sx={{ alignItems: "center", mb: 1 }}>
                    <Typography variant="subtitle1" sx={{ fontWeight: 700, flex: 1 }}>
                      {data.sampleTitle ?? "Draft"}
                    </Typography>
                    <StatusChip tone="review" label="Drafted by AI" />
                  </Stack>
                  <Box sx={{ p: 2, borderRadius: 2, bgcolor: "var(--color-bg2)", whiteSpace: "pre-wrap", fontSize: 14 }}>
                    {data.sampleText}
                  </Box>
                </Paper>
              )}

              {data.checks.length > 0 && (
                <Paper elevation={0} sx={cardSx}>
                  <Typography variant="subtitle1" sx={{ fontWeight: 700, mb: 1 }}>
                    Checked before it reached you
                  </Typography>
                  <Stack spacing={0.75}>
                    {data.checks.map(([label, result]) => (
                      <Stack key={label} direction="row" spacing={1} sx={{ alignItems: "center" }}>
                        <Typography variant="body2" sx={{ flex: 1 }}>{label}</Typography>
                        <StatusChip tone={result === "Pass" ? "ok" : "review"} label={result} />
                      </Stack>
                    ))}
                  </Stack>
                </Paper>
              )}
            </Stack>

            <Stack spacing={2}>
              {data.status === "done" ? (
                <Alert severity="success" icon={<Icon icon="material-symbols:check-rounded" width={20} />}>
                  {data.doneNote ?? "Done"}
                </Alert>
              ) : (
                <Paper elevation={0} sx={cardSx}>
                  <TaskDecisionBar
                    key={data.id}
                    kind={data.kind}
                    choices={data.choices}
                    runId={data.runId}
                    secondApprover={data.secondApprover}
                    busy={busy}
                    onDecide={decide}
                  />
                </Paper>
              )}
              <Button
                variant="outlined"
                startIcon={<Icon icon="material-symbols:chat-outline-rounded" width={18} />}
                onClick={() => void nav("/")}
              >
                Ask Utinix about this
              </Button>
            </Stack>
          </Box>
        </Stack>
      )}
    </Box>
  );
};

export default TaskDetailPage;
