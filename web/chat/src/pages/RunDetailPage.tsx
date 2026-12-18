import { useState } from "react";
import { useNavigate, useParams } from "react-router";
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
import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";
import { Icon } from "@iconify/react";
import RunStepRow from "components/sections/agents/RunStepRow";
import ApproveStepInline from "components/sections/agents/ApproveStepInline";
import AgentLevelChip from "components/sections/agents/AgentLevelChip";
import { AgentIcon, Bar, RunPill } from "components/sections/agents/refUi";
import { Bdg, Callout, PageShell, RefCard } from "components/sections/assistants/ui";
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
    <PageShell>
      {error !== undefined && <Alert severity="error">This run could not be loaded.</Alert>}
      <Box sx={{ display: "flex", justifyContent: "space-between", alignItems: "flex-end", gap: 2, flexWrap: "wrap" }}>
        <Stack direction="row" spacing={1.75} sx={{ alignItems: "flex-start" }}>
          <AgentIcon size={52} />
          <Box>
            {data !== undefined && (
              <Stack direction="row" spacing={0.75} sx={{ alignItems: "center", flexWrap: "wrap" }}>
                <RunPill status={data.status} />
                <AgentLevelChip level={data.level} />
                {data.test && <Bdg>Test run · sample data</Bdg>}
              </Stack>
            )}
            <Typography component="h1" sx={{ fontSize: 30, fontWeight: 700, lineHeight: 1.25, mt: 0.75 }}>
              {data?.agentName ?? "Agent run"}
            </Typography>
            {data !== undefined && (
              <Typography sx={{ mt: 0.75, color: "text.secondary", fontSize: 14 }}>
                Run {data.id.toUpperCase()} · started {data.startedAt} by {data.by} · runs as Priya Sen
              </Typography>
            )}
          </Box>
        </Stack>
        {data !== undefined &&
          (active ? (
            <Button
              variant="outlined"
              color="inherit"
              sx={{ color: "var(--color-err-t)" }}
              startIcon={<Icon icon="material-symbols:stop-outline-rounded" width={16} />}
              onClick={() => { setConfirmStop(true); }}
            >
              Stop the run
            </Button>
          ) : (
            <Button variant="outlined" startIcon={<Icon icon="material-symbols:replay-rounded" width={16} />} onClick={() => void runAgain()}>
              Run again
            </Button>
          ))}
      </Box>

      {data?.note !== undefined && <Callout>{data.note}</Callout>}

      {data !== undefined && (
        <Box sx={{ display: "flex", gap: "24px", alignItems: "flex-start", flexWrap: "wrap" }}>
          <RefCard sx={{ flex: "999 1 520px", minWidth: 0, gap: 0 }}>
            <Stack direction="row" sx={{ alignItems: "center" }}>
              <Typography component="h3" sx={{ flex: 1, fontSize: 16, fontWeight: 600 }}>Plan</Typography>
              <Typography sx={{ fontSize: 12, color: "text.secondary" }}>
                {data.plan.filter((s) => s.state === "done").length} of {data.plan.length} steps
              </Typography>
            </Stack>
            <Box component="ol" sx={{ listStyle: "none", m: 0, p: 0 }}>
              {data.plan.map((s, i) => (
                <RunStepRow key={s.title} step={s} n={i + 1}>
                  {data.waitingStep?.index === i && (
                    <ApproveStepInline
                      title={data.waitingStep.title}
                      fields={data.waitingStep.fields}
                      approvers={data.waitingStep.approvers}
                      requireSecond={data.waitingStep.requireSecondApprover}
                      onStop={() => { setConfirmStop(true); }}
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
                  )}
                </RunStepRow>
              ))}
            </Box>
          </RefCard>

          <Stack sx={{ flex: "1 1 320px", minWidth: 0, gap: "16px" }}>
            <RefCard outlined={false} sx={{ gap: "10px" }}>
              <Typography component="h3" sx={{ fontSize: 16, fontWeight: 600 }}>Limits</Typography>
              {(
                [
                  ["Steps", data.limits.steps, "", ""],
                  ["Time", data.limits.minutes, "", " min"],
                  ["Cost", data.limits.costINR, "₹ ", ""],
                ] as const
              ).map(([label, [used, max], pre, post]) => (
                <Stack key={label} sx={{ gap: "4px" }}>
                  <Stack direction="row" sx={{ fontSize: 12 }}>
                    <Box sx={{ flex: 1, color: "text.secondary" }}>{label}</Box>
                    <b>{pre}{used}{post} of {pre}{max}{post}</b>
                  </Stack>
                  <Bar pct={pct(used, max)} />
                </Stack>
              ))}
              <Typography sx={{ fontSize: 12, color: "var(--color-text3)" }}>The run stops if any limit is reached.</Typography>
            </RefCard>

            {data.outputs.length > 0 && (
              <RefCard outlined={false}>
                <Typography component="h3" sx={{ fontSize: 16, fontWeight: 600 }}>Results</Typography>
                {data.outputs.map((o) => (
                  <Stack key={o.filename} direction="row" spacing={1.25} sx={{ alignItems: "center" }}>
                    <Box sx={{ width: 34, height: 34, borderRadius: "10px", bgcolor: "var(--color-primary-l)", color: "var(--color-primary-t)", fontSize: 11.5, fontWeight: 700, display: "flex", alignItems: "center", justifyContent: "center", flex: "none" }}>
                      {o.type}
                    </Box>
                    <Box sx={{ flex: 1, minWidth: 0 }}>
                      <Typography sx={{ fontSize: 13, fontWeight: 700 }}>{o.filename}</Typography>
                      <Typography sx={{ fontSize: 12, color: "text.secondary" }}>{o.detail}</Typography>
                    </Box>
                  </Stack>
                ))}
              </RefCard>
            )}

            <RefCard outlined={false}>
              <Typography component="h3" sx={{ fontSize: 16, fontWeight: 600 }}>Checks on this run</Typography>
              {data.checks.map((c) => (
                <Stack key={c.label} direction="row" spacing={1} sx={{ alignItems: "center", fontSize: 13 }}>
                  <Box sx={{ color: c.ok ? "var(--color-ok-t)" : "var(--color-err-t)", display: "flex" }}>
                    <Icon icon={c.ok ? "material-symbols:check-rounded" : "material-symbols:error-outline-rounded"} width={18} />
                  </Box>
                  <Box sx={{ flex: 1 }}>
                    <b>{c.label}</b> <Box component="span" sx={{ color: "text.secondary" }}>{c.detail}</Box>
                  </Box>
                </Stack>
              ))}
            </RefCard>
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
    </PageShell>
  );
};

export default RunDetailPage;
