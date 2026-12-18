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
  p: "18px",
  borderRadius: "14px",
  border: "1px solid var(--color-line)",
  bgcolor: "var(--color-surface)",
} as const;
const h3Sx = { fontWeight: 600, fontSize: 16, lineHeight: 1.25, mb: "10px" } as const;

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
    <Box sx={{ px: { xs: 2.5, md: 5 }, py: { xs: 3, md: 4 }, maxWidth: 1280, mx: "auto", "& > :first-of-type": { mb: 3 } }}>
      <PageHeader
        title={data?.title ?? "Task"}
        description={data === undefined ? undefined : `${data.workflowName} · ${data.from} · ${data.runId}`}
        actions={
          data !== undefined && (
            <>
              <StatusChip tone={taskTone(data.status, data.dueSoon)} label={taskLabel(data.status, data.dueSoon)} />
              {data.status === "todo" && (
                <Typography sx={{ color: "text.secondary", fontSize: 13 }}>Due {data.dueAt}</Typography>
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
            <Paper elevation={0} sx={{ p: "18px", borderRadius: "14px", bgcolor: "var(--color-bg2)" }}>
              <TaskStepperBar steps={data.steps} />
            </Paper>
          )}

          <Box
            sx={{
              display: "grid",
              gap: "24px",
              gridTemplateColumns: { xs: "1fr", md: "minmax(0, 999fr) minmax(320px, 1fr)" },
              alignItems: "start",
            }}
          >
            <Stack spacing="14px">
              <Paper elevation={0} sx={cardSx}>
                <Typography sx={h3Sx}>What this is</Typography>
                <Typography sx={{ fontSize: 14 }}>{data.summary}</Typography>
                {data.facts.length > 0 && (
                  <Box sx={{ display: "grid", gridTemplateColumns: "150px 1fr", gap: "6px 14px", mt: "10px" }}>
                    {data.facts.map(([k, v]) => (
                      <Box key={k} sx={{ display: "contents" }}>
                        <Typography sx={{ color: "text.secondary", fontSize: 13 }}>{k}</Typography>
                        <Typography sx={{ fontSize: 13 }}>{v}</Typography>
                      </Box>
                    ))}
                  </Box>
                )}
              </Paper>

              {data.sampleText !== undefined && (
                <Paper elevation={0} sx={cardSx}>
                  <Stack direction="row" sx={{ alignItems: "center", mb: "8px" }}>
                    <Typography sx={{ ...h3Sx, mb: 0, flex: 1 }}>
                      {data.sampleTitle ?? "Draft"}
                    </Typography>
                    <StatusChip tone="review" label="Drafted by AI" />
                  </Stack>
                  <Box sx={{ p: "12px 14px", borderRadius: "12px", bgcolor: "var(--color-bg2)", whiteSpace: "pre-wrap", fontSize: 13 }}>
                    {data.sampleText}
                  </Box>
                </Paper>
              )}

              {data.checks.length > 0 && (
                <Paper elevation={0} sx={cardSx}>
                  <Typography sx={{ ...h3Sx, mb: "8px" }}>
                    Checked before it reached you
                  </Typography>
                  <Stack spacing="8px">
                    {data.checks.map(([label, result]) => (
                      <Stack key={label} direction="row" spacing={1} sx={{ alignItems: "center" }}>
                        <Typography sx={{ flex: 1, fontSize: 13 }}>{label}</Typography>
                        <StatusChip tone={result === "Pass" ? "ok" : "review"} label={result} />
                      </Stack>
                    ))}
                  </Stack>
                </Paper>
              )}
            </Stack>

            <Stack spacing="14px">
              {data.status === "done" ? (
                <Alert severity="success" icon={<Icon icon="material-symbols:check-rounded" width={20} />}>
                  {data.doneNote ?? "Done"}
                </Alert>
              ) : (
                <Paper elevation={0} sx={{ ...cardSx, border: 0, bgcolor: "var(--color-bg2)" }}>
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
                color="inherit"
                sx={{ borderColor: "var(--color-line)", fontWeight: 500 }}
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
