import { useState } from "react";
import { useParams, Link as RouterLink } from "react-router";
import useSWR from "swr";
import Box from "@mui/material/Box";
import Paper from "@mui/material/Paper";
import Skeleton from "@mui/material/Skeleton";
import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";
import PageHeader from "components/common/PageHeader";
import Tabs from "components/common/Tabs";
import TaskRow, { type TaskRowData } from "components/sections/tasks/TaskRow";
import { Icon } from "@iconify/react";

interface WorkflowStarter { i: number; title: string; desc: string }

const TasksPage = (): JSX.Element => {
  const { inbox } = useParams<{ inbox?: string }>();
  const [tab, setTab] = useState<string>(inbox ?? "todo");
  const { data, isLoading } = useSWR<{ items: TaskRowData[] }>(
    tab === "start" ? null : `/tasks?inbox=${tab}`,
  );
  const { data: starters } = useSWR<WorkflowStarter[]>(
    tab === "start" ? "/workflows/forms" : null,
  );

  return (
    <Box sx={{ px: { xs: 2.5, md: 5 }, py: { xs: 3, md: 4 }, maxWidth: 960, mx: "auto" }}>
      <PageHeader title="Tasks" description="Approvals and inputs that need you." />
      <Tabs
        value={tab}
        onChange={setTab}
        items={[
          { value: "todo", label: "To do" },
          { value: "started", label: "Started by me" },
          { value: "done", label: "Done" },
          { value: "start", label: "Start a workflow" },
        ]}
      />

      {tab !== "start" ? (
        <Stack spacing={1.5} sx={{ mt: 3 }}>
          {isLoading && Array.from({ length: 4 }).map((_, i) => (
            <Skeleton key={i} variant="rounded" height={88} />
          ))}
          {!isLoading && (data?.items ?? []).map((t) => <TaskRow key={t.id} task={t} />)}
          {!isLoading && (data?.items ?? []).length === 0 && (
            <Paper elevation={0} sx={{ p: 4, borderRadius: 3, bgcolor: "var(--color-bg2)", textAlign: "center" }}>
              <Icon icon="material-symbols:inbox-rounded" width={40} />
              <Typography sx={{ mt: 1, color: "text.secondary" }}>
                Nothing in this inbox.
              </Typography>
            </Paper>
          )}
        </Stack>
      ) : (
        <Stack spacing={1.5} sx={{ mt: 3 }}>
          {(starters ?? []).map((s) => (
            <Paper
              key={s.i}
              component={RouterLink}
              to={`/start/${s.i}`}
              elevation={0}
              sx={{
                p: 2,
                borderRadius: 3,
                border: "1px solid var(--color-line)",
                bgcolor: "var(--color-surface)",
                textDecoration: "none",
                color: "var(--color-text)",
                "&:hover": { borderColor: "var(--color-line2)" },
              }}
            >
              <Typography sx={{ fontWeight: 600 }}>{s.title}</Typography>
              <Typography variant="caption" sx={{ color: "text.secondary" }}>{s.desc}</Typography>
            </Paper>
          ))}
        </Stack>
      )}
    </Box>
  );
};

export default TasksPage;
