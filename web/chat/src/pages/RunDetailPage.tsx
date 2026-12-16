import { useState } from "react";
import { Link as RouterLink, useNavigate, useParams } from "react-router";
import useSWR, { useSWRConfig } from "swr";
import { useSnackbar } from "notistack";
import Alert from "@mui/material/Alert";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Dialog from "@mui/material/Dialog";
import DialogActions from "@mui/material/DialogActions";
import DialogContent from "@mui/material/DialogContent";
import DialogContentText from "@mui/material/DialogContentText";
import DialogTitle from "@mui/material/DialogTitle";
import Paper from "@mui/material/Paper";
import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";
import { Icon } from "@iconify/react";
import PageHeader from "components/common/PageHeader";
import StatusChip from "components/common/StatusChip";
import CapacityBar from "components/common/CapacityBar";
import RunStepRow from "components/sections/agents/RunStepRow";
import ApproveStepInline from "components/sections/agents/ApproveStepInline";
import AgentLevelChip from "components/sections/agents/AgentLevelChip";
import { runLabel, runTone } from "components/sections/agents/runStatus";
import { paths } from "routes/paths";
import { approveStep, runNow, skipStep, stopRun, type RunDetail } from "services/api/agents";

const pct = (used: number, max: number): number => (max <= 0 ? 0 : Math.min(100, (used / max) * 100));

const RunDetailPage = (): JSX.Element => {
  const { id = "" } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { enqueueSnackbar } = useSnackbar();
  const { mutate: globalMutate } = useSWRConfig();
  const { data, mutate, error } = useSWR<RunDetail, Error>(id === "" ? null : `/runs/${id}`, {
    refreshInterval: (d) => (d?.status === "running" ? 1000 : 0),
  });
  const [confirmStop, setConfirmStop] = useState(false);

  const refresh = async (): Promise<void> => {
    await mutate();
    void globalMutate("/runs");
  };
  const report = (): void => {
    enqueueSnackbar("That did not work. Please try again.", { variant: "error" });
  };

  const active = data?.status === "running" || data?.status === "waitingForYou";

  const doStop = async (): Promise<void> => {
    setConfirmStop(false);
    try {
      await stopRun(id);
      await refresh();
      enqueueSnackbar("Run stopped", { variant: "success" });
    } catch {
      report();
    }
  };

  const runAgain = async (): Promise<void> => {
    if (data === undefined) return;
    try {
      const r = await runNow(data.agentId);
      void globalMutate("/runs");
      void navigate(paths.run(r.id));
    } catch {
      report();
    }
  };

  return (
    <Box sx={{ px: { xs: 2.5, md: 5 }, py: { xs: 3, md: 4 }, maxWidth: 1280, mx: "auto" }}>
      <Button
        component={RouterLink}
        to={data === undefined ? paths.agents("runs") : paths.agent(data.agentId)}
        size="small"
        startIcon={<Icon icon="material-symbols:arrow-back-rounded" width={16} />}
        sx={{ textTransform: "none", color: "text.secondary", mb: 1 }}
      >
        {data?.agentName ?? "Agents"}
      </Button>
      {error !== undefined && <Alert severity="error">This run could not be loaded.</Alert>}
      <PageHeader
        title={data?.agentName ?? "Agent run"}
        description={
          data === undefined ? undefined : `Run ${data.id.toUpperCase()}, started ${data.startedAt} by ${data.by}. Runs as Priya Sen.`
        }
        actions={
          data === undefined ? undefined : (
            <>
              <StatusChip tone={runTone(data.status)} label={runLabel(data.status)} />
              <AgentLevelChip level={data.level} />
              {data.test && <StatusChip tone="neutral" label="Test run, sample data" />}
              {active ? (
                <Button
                  color="error"
                  startIcon={<Icon icon="material-symbols:stop-circle-outline-rounded" width={18} />}
                  onClick={() => { setConfirmStop(true); }}
                >
                  Stop the run
                </Button>
              ) : (
                <Button
                  startIcon={<Icon icon="material-symbols:replay-rounded" width={18} />}
                  onClick={() => void runAgain()}
                >
                  Run again
                </Button>
              )}
            </>
          )
        }
      />

      {data?.note !== undefined && <Alert severity="info" sx={{ mb: 2 }}>{data.note}</Alert>}

      {data !== undefined && (
        <Box sx={{ display: "grid", gap: 3, gridTemplateColumns: { xs: "1fr", md: "2fr 1fr" }, alignItems: "start" }}>
          <Paper elevation={0} sx={{ p: 2.5, borderRadius: 3, bgcolor: "var(--color-bg2)" }}>
            <Stack direction="row" spacing={2} sx={{ alignItems: "center", mb: 1 }}>
              <Typography variant="subtitle1" sx={{ fontWeight: 700, flex: 1 }}>Plan</Typography>
              <Typography variant="caption" sx={{ color: "text.secondary" }}>
                {data.plan.filter((s) => s.state === "done").length} of {data.plan.length} steps
              </Typography>
            </Stack>
            {data.plan.map((s, i) => (
              <Box key={i} sx={{ borderBottom: "1px solid var(--color-line)" }}>
                <RunStepRow step={s} />
                {data.waitingStep?.index === i && (
                  <Box sx={{ ml: 4, mb: 2 }}>
                    <ApproveStepInline
                      title={data.waitingStep.title}
                      fields={data.waitingStep.fields}
                      approvers={data.waitingStep.approvers}
                      requireSecond={data.waitingStep.requireSecondApprover}
                      onApprove={async (overrides, second) => {
                        try {
                          await approveStep(id, i, {
                            overrides,
                            ...(second !== undefined && { secondApproverId: second }),
                          });
                          await refresh();
                          enqueueSnackbar("Approved and recorded with your name", { variant: "success" });
                        } catch {
                          report();
                        }
                      }}
                      onCancel={async () => {
                        try {
                          await skipStep(id, i);
                          await refresh();
                          enqueueSnackbar("Step skipped", { variant: "info" });
                        } catch {
                          report();
                        }
                      }}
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
                <CapacityBar label="Steps" usedPct={pct(...data.limits.steps)} detailText={`${String(data.limits.steps[0])} of ${String(data.limits.steps[1])}`} />
                <CapacityBar label="Time" usedPct={pct(...data.limits.minutes)} detailText={`${String(data.limits.minutes[0])} of ${String(data.limits.minutes[1])} min`} />
                <CapacityBar label="Cost" usedPct={pct(...data.limits.costINR)} detailText={`Rs ${String(data.limits.costINR[0])} of Rs ${String(data.limits.costINR[1])}`} />
              </Stack>
              <Typography variant="caption" sx={{ color: "text.secondary", display: "block", mt: 1 }}>
                The run stops if any limit is reached.
              </Typography>
            </Paper>

            {data.outputs.length > 0 && (
              <Paper elevation={0} sx={{ p: 2.5, borderRadius: 3, bgcolor: "var(--color-bg2)" }}>
                <Typography variant="subtitle2" sx={{ fontWeight: 700, mb: 1 }}>Results</Typography>
                <Stack spacing={1}>
                  {data.outputs.map((o, i) => (
                    <Stack key={i} direction="row" spacing={1.5} sx={{ alignItems: "center" }}>
                      <Icon icon="material-symbols:description-outline-rounded" width={18} />
                      <Stack sx={{ flex: 1 }}>
                        <Typography variant="body2" sx={{ fontWeight: 500 }}>{o.filename}</Typography>
                        <Typography variant="caption" sx={{ color: "text.secondary" }}>{o.detail}</Typography>
                      </Stack>
                    </Stack>
                  ))}
                </Stack>
              </Paper>
            )}

            <Paper elevation={0} sx={{ p: 2.5, borderRadius: 3, bgcolor: "var(--color-bg2)" }}>
              <Typography variant="subtitle2" sx={{ fontWeight: 700, mb: 1 }}>Checks on this run</Typography>
              <Stack spacing={0.75}>
                {data.checks.map((c, i) => (
                  <Stack key={i} direction="row" spacing={1} sx={{ alignItems: "center" }}>
                    <Icon
                      icon={c.ok ? "material-symbols:check-circle-rounded" : "material-symbols:error-rounded"}
                      width={18}
                      color={c.ok ? "var(--color-ok-t)" : "var(--color-err-t)"}
                    />
                    <Typography variant="body2"><b>{c.label}</b> <Box component="span" sx={{ color: "text.secondary" }}>{c.detail}</Box></Typography>
                  </Stack>
                ))}
              </Stack>
            </Paper>
          </Stack>
        </Box>
      )}

      <Dialog open={confirmStop} onClose={() => { setConfirmStop(false); }}>
        <DialogTitle>Stop this run?</DialogTitle>
        <DialogContent>
          <DialogContentText>
            Steps already done stay done. Nothing else will run. You can start it again later.
          </DialogContentText>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => { setConfirmStop(false); }}>Keep running</Button>
          <Button color="error" variant="contained" onClick={() => void doStop()}>Stop the run</Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
};

export default RunDetailPage;
