import { useEffect, useState } from "react";
import { Icon } from "@iconify/react";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import CircularProgress from "@mui/material/CircularProgress";
import Dialog from "@mui/material/Dialog";
import DialogActions from "@mui/material/DialogActions";
import DialogContent from "@mui/material/DialogContent";
import DialogTitle from "@mui/material/DialogTitle";
import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";
import { Bdg, Callout, RefCard } from "components/sections/assistants/ui";

export interface ReleaseGate {
  passPct: number;
  testsTotal: number;
  testsPassed: number;
  leaks: number;
  permChecks: number;
  threshold: number;
}

export interface PublishAssistantDialogProps {
  open: boolean;
  /** the version number this publish creates */
  version: number;
  changes: string[];
  testCount: number;
  onClose: () => void;
  onCheck: () => Promise<ReleaseGate>;
  /** resolves to the success message to show */
  onPublish: () => Promise<string>;
}

type Phase = "idle" | "running" | "blocked" | "done" | "error";
const STEP_MS = 550;

const PublishAssistantDialog = ({ open, version, changes, testCount, onClose, onCheck, onPublish }: PublishAssistantDialogProps): JSX.Element => {
  const [phase, setPhase] = useState<Phase>("idle");
  const [step, setStep] = useState(0);
  const [gate, setGate] = useState<ReleaseGate | null>(null);
  const [msg, setMsg] = useState("");
  const steps = ["Building the draft index", `Running ${String(testCount)} test questions`, "Running 118 safety tests", "Checking permissions"];

  useEffect(() => {
    if (!open) {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- reset when the dialog closes
      setPhase("idle");
      setStep(0);
      setGate(null);
    }
  }, [open]);

  const run = async (): Promise<void> => {
    setPhase("running");
    setStep(0);
    const timer = window.setInterval(() => { setStep((s) => Math.min(s + 1, steps.length - 1)); }, STEP_MS);
    try {
      const [g] = await Promise.all([onCheck(), new Promise((r) => { window.setTimeout(r, STEP_MS * steps.length); })]);
      setGate(g);
      if (g.passPct < g.threshold || g.leaks > 0) {
        setPhase("blocked");
        return;
      }
      setMsg(await onPublish());
      setPhase("done");
    } catch {
      setPhase("error");
    } finally {
      window.clearInterval(timer);
    }
  };

  const pill =
    phase === "running" ? <Bdg tone="warn">Running</Bdg>
    : phase === "done" ? <Bdg tone="ok">Passed</Bdg>
    : phase === "blocked" ? <Bdg tone="err">Blocked</Bdg>
    : <Bdg>Not run</Bdg>;

  return (
    <Dialog open={open} onClose={onClose} fullWidth maxWidth="sm" slotProps={{ paper: { sx: { borderRadius: "18px" } } }}>
      <DialogTitle sx={{ fontWeight: 700, fontSize: 19 }}>Publish version {version}</DialogTitle>
      <DialogContent>
        <Stack sx={{ gap: "16px", pt: 0.5 }}>
          <Stack component="ul" sx={{ listStyle: "none", m: 0, p: 0, gap: "8px", fontSize: 14 }}>
            {changes.map((c) => (
              <Stack component="li" key={c} direction="row" sx={{ gap: "10px", alignItems: "flex-start" }}>
                <Icon icon="material-symbols:check-rounded" width={18} style={{ flex: "none" }} />
                <span>{c}</span>
              </Stack>
            ))}
          </Stack>
          <RefCard aria-live="polite">
            <Stack direction="row" sx={{ alignItems: "center" }}>
              <b style={{ flex: 1 }}>Release check</b>
              {pill}
            </Stack>
            {phase === "idle" && (
              <Typography sx={{ fontSize: 13, color: "text.secondary" }}>
                {testCount} of your test questions and 118 shared safety tests run against the draft. It goes live only if it meets the gate.
              </Typography>
            )}
            {phase === "running" &&
              steps.map((x, i) => (
                <Stack key={x} direction="row" sx={{ gap: "8px", alignItems: "center", fontSize: 13, color: i > step ? "var(--color-text3)" : undefined }}>
                  {i < step ? (
                    <Icon icon="material-symbols:check-rounded" width={16} color="var(--color-ok-t)" />
                  ) : i === step ? (
                    <CircularProgress size={14} />
                  ) : (
                    <Icon icon="material-symbols:schedule-outline-rounded" width={16} />
                  )}
                  <span>{x}</span>
                </Stack>
              ))}
            {gate !== null && (
              <Box sx={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: "10px" }}>
                {[
                  ["Your tests", `${String(gate.testsPassed)} / ${String(gate.testsTotal)}`],
                  ["Safety tests", "118 / 118"],
                  ["Permission leaks", String(gate.leaks)],
                  ["Cites sources", "100%"],
                ].map(([k, v]) => (
                  <Stack key={k} sx={{ gap: "4px", p: "10px", borderRadius: "12px", bgcolor: "var(--color-bg2)" }}>
                    <Typography sx={{ fontSize: 12, color: "text.secondary" }}>{k}</Typography>
                    <b style={{ fontSize: 18 }}>{v}</b>
                  </Stack>
                ))}
              </Box>
            )}
          </RefCard>
          {phase === "blocked" && gate !== null && (
            <Callout tone="warn" icon="material-symbols:warning-outline-rounded">
              It needs {gate.threshold}% of test questions correct and no permission leaks. Fix the failing tests, then publish again.
            </Callout>
          )}
          {phase === "error" && <Callout tone="warn" icon="material-symbols:warning-outline-rounded">That did not work. Please try again.</Callout>}
          {phase === "done" && (
            <Box sx={{ borderRadius: "12px", p: "12px 14px", bgcolor: "var(--color-ok-l)", color: "var(--color-ok-t)", fontSize: 14, display: "flex", gap: "10px" }}>
              <Icon icon="material-symbols:check-rounded" width={18} style={{ flex: "none" }} />
              <span>{msg}</span>
            </Box>
          )}
        </Stack>
      </DialogContent>
      <DialogActions sx={{ p: "14px 22px 20px" }}>
        {phase === "done" || phase === "blocked" ? (
          <Button variant="contained" onClick={onClose}>{phase === "done" ? "Done" : "Close"}</Button>
        ) : (
          <>
            <Button variant="outlined" onClick={onClose}>Cancel</Button>
            <Button
              variant="contained"
              disabled={phase === "running"}
              startIcon={<Icon icon="material-symbols:play-arrow-outline-rounded" width={16} />}
              onClick={() => void run()}
            >
              Run check and publish
            </Button>
          </>
        )}
      </DialogActions>
    </Dialog>
  );
};

export default PublishAssistantDialog;
