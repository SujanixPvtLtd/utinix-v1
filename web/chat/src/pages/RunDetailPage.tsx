import { useState } from "react";
import { useParams } from "react-router";
import useSWR from "swr";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Paper from "@mui/material/Paper";
import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";
import { Icon } from "@iconify/react";
import PageHeader from "components/common/PageHeader";
import StatusChip from "components/common/StatusChip";
import CapacityBar from "components/common/CapacityBar";
import RunStepRow, { type RunStep } from "components/sections/agents/RunStepRow";
import ApproveStepInline from "components/sections/agents/ApproveStepInline";

interface RunDetail {
  id: string;
  agentName: string;
  status: "running" | "waitingForYou" | "completed" | "stopped" | "failed";
  startedAt: string;
  plan: RunStep[];
  waitingStep?: {
    index: number;
    title: string;
    fields: { label: string; value: string }[];
    requireSecondApprover: boolean;
    approvers: { id: string; name: string }[];
  };
  limits: { steps: [used: number, max: number]; minutes: [number, number]; costINR: [number, number]; records: [number, number] };
  outputs: { filename: string; type: string; detail: string }[];
  checks: { label: string; ok: boolean }[];
}

const RunDetailPage = (): JSX.Element => {
  const { id = "" } = useParams<{ id: string }>();
  const { data } = useSWR<RunDetail>(id === "" ? null : `/runs/${id}`);
  const [editMode, setEditMode] = useState(false);

  return (
    <Box sx={{ px: { xs: 2.5, md: 5 }, py: { xs: 3, md: 4 }, maxWidth: 1280, mx: "auto" }}>
      <PageHeader
        title={data?.agentName ?? "Agent run"}
        description={data === undefined ? undefined : `Run ${data.id} · started ${data.startedAt}`}
        actions={
          <>
            <Button startIcon={<Icon icon="material-symbols:edit-rounded" width={18} />} onClick={() => setEditMode((e) => !e)}>
              {editMode ? "Done" : "Edit"}
            </Button>
            <Button color="error" startIcon={<Icon icon="material-symbols:stop-circle-outline-rounded" width={18} />}>
              Stop
            </Button>
          </>
        }
      />

      {data !== undefined && (
        <Box sx={{ display: "grid", gap: 3, gridTemplateColumns: { xs: "1fr", md: "2fr 1fr" } }}>
          <Paper elevation={0} sx={{ p: 2.5, borderRadius: 3, bgcolor: "var(--color-bg2)" }}>
            <Stack direction="row" alignItems="center" spacing={2} sx={{ mb: 2 }}>
              <Typography variant="subtitle1" sx={{ fontWeight: 700, flex: 1 }}>Plan</Typography>
              <StatusChip
                tone={
                  data.status === "completed" ? "ok" :
                  data.status === "failed" ? "err" :
                  data.status === "waitingForYou" ? "warn" :
                  data.status === "stopped" ? "neutral" : "processing"
                }
                label={data.status === "waitingForYou" ? "Waiting for you" : data.status}
              />
            </Stack>
            {data.plan.map((s, i) => (
              <Box key={i}>
                <RunStepRow step={s} />
                {data.waitingStep !== undefined && data.waitingStep.index === i && (
                  <Box sx={{ ml: 4, mb: 2 }}>
                    <ApproveStepInline
                      title={data.waitingStep.title}
                      fields={data.waitingStep.fields}
                      approvers={data.waitingStep.approvers}
                      requireSecond={data.waitingStep.requireSecondApprover}
                      onApprove={async () => {}}
                      onCancel={async () => {}}
                    />
                  </Box>
                )}
              </Box>
            ))}
          </Paper>

          <Stack spacing={2}>
            <Paper elevation={0} sx={{ p: 2.5, borderRadius: 3, bgcolor: "var(--color-bg2)" }}>
              <Typography variant="subtitle2" sx={{ fontWeight: 700, mb: 1 }}>Limits</Typography>
              <Stack spacing={1.5}>
                <CapacityBar label="Steps" usedPct={(data.limits.steps[0] / data.limits.steps[1]) * 100} detailText={`${data.limits.steps[0]} / ${data.limits.steps[1]}`} />
                <CapacityBar label="Minutes" usedPct={(data.limits.minutes[0] / data.limits.minutes[1]) * 100} detailText={`${data.limits.minutes[0]} / ${data.limits.minutes[1]}`} />
                <CapacityBar label="Cost" usedPct={(data.limits.costINR[0] / data.limits.costINR[1]) * 100} detailText={`₹${data.limits.costINR[0]} / ₹${data.limits.costINR[1]}`} />
                <CapacityBar label="Records" usedPct={(data.limits.records[0] / data.limits.records[1]) * 100} detailText={`${data.limits.records[0]} / ${data.limits.records[1]}`} />
              </Stack>
            </Paper>

            <Paper elevation={0} sx={{ p: 2.5, borderRadius: 3, bgcolor: "var(--color-bg2)" }}>
              <Typography variant="subtitle2" sx={{ fontWeight: 700, mb: 1 }}>Outputs</Typography>
              <Stack spacing={1}>
                {data.outputs.map((o, i) => (
                  <Stack key={i} direction="row" spacing={1.5} alignItems="center">
                    <Icon icon="material-symbols:description-outline-rounded" width={18} />
                    <Stack sx={{ flex: 1 }}>
                      <Typography variant="body2" sx={{ fontWeight: 500 }}>{o.filename}</Typography>
                      <Typography variant="caption" sx={{ color: "text.secondary" }}>{o.detail}</Typography>
                    </Stack>
                  </Stack>
                ))}
              </Stack>
            </Paper>

            <Paper elevation={0} sx={{ p: 2.5, borderRadius: 3, bgcolor: "var(--color-bg2)" }}>
              <Typography variant="subtitle2" sx={{ fontWeight: 700, mb: 1 }}>Checks on this run</Typography>
              <Stack spacing={0.75}>
                {data.checks.map((c, i) => (
                  <Stack key={i} direction="row" alignItems="center" spacing={1}>
                    <Icon
                      icon={c.ok ? "material-symbols:check-circle-rounded" : "material-symbols:error-rounded"}
                      width={18}
                      color={c.ok ? "var(--color-ok-t)" : "var(--color-err-t)"}
                    />
                    <Typography variant="body2">{c.label}</Typography>
                  </Stack>
                ))}
              </Stack>
            </Paper>
          </Stack>
        </Box>
      )}
    </Box>
  );
};

export default RunDetailPage;
