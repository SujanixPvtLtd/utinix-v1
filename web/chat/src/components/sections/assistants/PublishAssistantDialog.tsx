import { useEffect, useState } from "react";
import Alert from "@mui/material/Alert";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Dialog from "@mui/material/Dialog";
import DialogActions from "@mui/material/DialogActions";
import DialogContent from "@mui/material/DialogContent";
import DialogTitle from "@mui/material/DialogTitle";
import LinearProgress from "@mui/material/LinearProgress";
import Stack from "@mui/material/Stack";
import TextField from "@mui/material/TextField";
import Typography from "@mui/material/Typography";
import { Icon } from "@iconify/react";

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
  onClose: () => void;
  onCheck: () => Promise<ReleaseGate>;
  onPublish: (comment: string) => Promise<void>;
}

const PublishAssistantDialog = ({
  open,
  onClose,
  onCheck,
  onPublish,
}: PublishAssistantDialogProps): JSX.Element => {
  const [comment, setComment] = useState("");
  const [running, setRunning] = useState(false);
  const [gate, setGate] = useState<ReleaseGate | null>(null);
  const [error, setError] = useState(false);

  useEffect(() => {
    if (!open) {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- reset the draft when the dialog closes
      setComment("");
      setGate(null);
      setRunning(false);
      setError(false);
    }
  }, [open]);

  const start = async (): Promise<void> => {
    setRunning(true);
    setError(false);
    try {
      setGate(await onCheck());
    } catch {
      setError(true);
    } finally {
      setRunning(false);
    }
  };

  const publish = async (): Promise<void> => {
    setRunning(true);
    try {
      await onPublish(comment);
      onClose();
    } catch {
      setError(true);
    } finally {
      setRunning(false);
    }
  };

  const okToShip = gate !== null && gate.passPct >= gate.threshold && gate.leaks === 0;

  return (
    <Dialog open={open} onClose={onClose} fullWidth maxWidth="sm">
      <DialogTitle sx={{ fontWeight: 700 }}>Publish draft</DialogTitle>
      <DialogContent>
        <Stack spacing={2.5} sx={{ mt: 1 }}>
          <TextField
            label="Change notes (shown in history)"
            value={comment}
            onChange={(e) => { setComment(e.target.value); }}
            multiline
            minRows={3}
          />
          {running && (
            <Box>
              <Typography variant="body2" sx={{ color: "text.secondary", mb: 1 }}>
                Running release check…
              </Typography>
              <LinearProgress />
            </Box>
          )}
          {error && <Alert severity="error">That did not work. Please try again.</Alert>}
          {gate !== null && (
            <Stack spacing={1.5}>
              <Row
                icon="material-symbols:check-circle-rounded"
                label="Index build"
                detail="Up to date"
                ok
              />
              <Row
                icon="material-symbols:quiz-rounded"
                label="User tests"
                detail={`${String(gate.testsPassed)} / ${String(gate.testsTotal)} passed (${String(gate.passPct)}%)`}
                ok={gate.passPct >= gate.threshold}
              />
              <Row
                icon="material-symbols:shield-rounded"
                label="Permission leaks (118 safety tests)"
                detail={gate.leaks === 0 ? "No leaks" : `${String(gate.leaks)} leaks found`}
                ok={gate.leaks === 0}
              />
              <Row
                icon="material-symbols:lock-rounded"
                label="Permission checks"
                detail={`${String(gate.permChecks)} groups verified`}
                ok
              />
              {!okToShip && (
                <Alert severity="warning">
                  The gate needs a pass ≥ {gate.threshold}% and zero permission leaks before you can publish.
                </Alert>
              )}
            </Stack>
          )}
        </Stack>
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose}>Cancel</Button>
        {gate === null ? (
          <Button variant="contained" disabled={running} onClick={() => void start()}>
            Run release check
          </Button>
        ) : (
          <Button variant="contained" disabled={!okToShip || running} onClick={() => void publish()}>
            Publish
          </Button>
        )}
      </DialogActions>
    </Dialog>
  );
};

const Row = ({
  icon,
  label,
  detail,
  ok,
}: {
  icon: string;
  label: string;
  detail: string;
  ok: boolean;
}): JSX.Element => (
  <Stack direction="row" spacing={1.5} sx={{ alignItems: "center" }}>
    <Icon
      icon={icon}
      width={20}
      color={ok ? "var(--color-ok-t)" : "var(--color-err-t)"}
    />
    <Stack sx={{ flex: 1 }}>
      <Typography variant="body2" sx={{ fontWeight: 500 }}>
        {label}
      </Typography>
      <Typography variant="caption" sx={{ color: "text.secondary" }}>
        {detail}
      </Typography>
    </Stack>
  </Stack>
);

export default PublishAssistantDialog;
