import { useParams } from "react-router";
import useSWR from "swr";
import Box from "@mui/material/Box";
import Paper from "@mui/material/Paper";
import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";
import PageHeader from "components/common/PageHeader";
import StatusChip from "components/common/StatusChip";
import TaskStepperBar, { type WorkflowStep } from "components/sections/tasks/TaskStepperBar";
import TaskDecisionBar, { type TaskDecisionKind } from "components/sections/tasks/TaskDecisionBar";

interface TaskDetail {
  id: string;
  title: string;
  workflowName: string;
  kind: "approval" | "input";
  from: string;
  dueAt: string;
  summary: string;
  facts: [string, string][];
  checks: [string, string][];
  sampleText?: string;
  choices?: string[];
  steps: WorkflowStep[];
}

const TaskDetailPage = (): JSX.Element => {
  const { id = "" } = useParams<{ id: string }>();
  const { data } = useSWR<TaskDetail>(id === "" ? null : `/tasks/${id}`);

  const decide = async (kind: TaskDecisionKind): Promise<void> => {
    await fetch(`/api/v1/tasks/${id}:decide`, {
      method: "POST",
      credentials: "include",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ decision: kind }),
    });
  };

  return (
    <Box sx={{ px: { xs: 2.5, md: 5 }, py: { xs: 3, md: 4 }, maxWidth: 960, mx: "auto" }}>
      <PageHeader
        title={data?.title ?? "Task"}
        description={data === undefined ? undefined : `${data.workflowName} · from ${data.from} · due ${data.dueAt}`}
      />
      {data !== undefined && (
        <Stack spacing={3}>
          <Paper elevation={0} sx={{ p: 2.5, borderRadius: 3, bgcolor: "var(--color-bg2)" }}>
            <TaskStepperBar steps={data.steps} />
          </Paper>

          <Paper elevation={0} sx={{ p: 3, borderRadius: 3, border: "1px solid var(--color-line)", bgcolor: "var(--color-surface)" }}>
            <Typography variant="subtitle1" sx={{ fontWeight: 700, mb: 1 }}>Summary</Typography>
            <Typography variant="body2" sx={{ color: "text.secondary" }}>{data.summary}</Typography>

            {data.facts.length > 0 && (
              <>
                <Typography variant="subtitle2" sx={{ fontWeight: 700, mt: 3, mb: 1 }}>Facts</Typography>
                <Box sx={{ display: "grid", gridTemplateColumns: "140px 1fr", gap: 1 }}>
                  {data.facts.map(([k, v], i) => (
                    <Box key={i} sx={{ display: "contents" }}>
                      <Typography variant="body2" sx={{ color: "text.secondary" }}>{k}</Typography>
                      <Typography variant="body2" sx={{ fontWeight: 500 }}>{v}</Typography>
                    </Box>
                  ))}
                </Box>
              </>
            )}

            {data.checks.length > 0 && (
              <>
                <Typography variant="subtitle2" sx={{ fontWeight: 700, mt: 3, mb: 1 }}>Checks</Typography>
                <Stack spacing={0.75}>
                  {data.checks.map(([label, result], i) => (
                    <Stack key={i} direction="row" spacing={1} alignItems="center">
                      <StatusChip tone={result === "ok" ? "ok" : "warn"} label={result} />
                      <Typography variant="body2">{label}</Typography>
                    </Stack>
                  ))}
                </Stack>
              </>
            )}

            {data.sampleText !== undefined && (
              <>
                <Typography variant="subtitle2" sx={{ fontWeight: 700, mt: 3, mb: 1 }}>Drafted text</Typography>
                <Box
                  sx={{
                    p: 2,
                    borderRadius: 2,
                    bgcolor: "var(--color-bg2)",
                    whiteSpace: "pre-wrap",
                    fontSize: 14,
                  }}
                >
                  {data.sampleText}
                </Box>
              </>
            )}

            <TaskDecisionBar kind={data.kind} onDecide={decide} />
          </Paper>
        </Stack>
      )}
    </Box>
  );
};

export default TaskDetailPage;
