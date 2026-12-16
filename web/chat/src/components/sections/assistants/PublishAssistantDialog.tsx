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
}

export interface PublishAssistantDialogProps {
  open: boolean;
  onClose: () => void;
  onPublish: (comment: string) => Promise<ReleaseGate>;
}

const PublishAssistantDialog = ({
  open,
  onClose,
  onPublish,
}: PublishAssistantDialogProps): JSX.Element => {
  const [comment, setComment] = useState("");
  const [running, setRunning] = useState(false);
  const [gate, setGate] = useState<ReleaseGate | null>(null);

  useEffect(() => {
    if (!open) {
      setComment("");
      setGate(null);
      setRunning(false);
    }
  }, [open]);

  const start = async (): Promise<void> => {
    setRunning(true);
    try {
      const g = await onPublish(comment);
      setGate(g);
    } finally {
      setRunning(false);
    }
  };

  const okToShip = gate !== null && gate.passPct >= 80 && gate.leaks === 0;

  return (
    <Dialog open={open} onClose={onClose} fullWidth maxWidth="sm">
      <DialogTitle sx={{ fontWeight: 700 }}>Publish draft</DialogTitle>
      <DialogContent>
        <Stack spacing={2.5} sx={{ mt: 1 }}>
          <TextField
            label="Change notes (shown in history)"
            value={comment}
            onChange={(e) => setComment(e.target.value)}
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
                detail={`${gate.testsPassed} / ${gate.testsTotal} passed (${gate.passPct}%)`}
                ok={gate.passPct >= 80}
              />
              <Row
                icon="material-symbols:shield-rounded"
                label="Permission leaks (118 safety tests)"
                detail={gate.leaks === 0 ? "No leaks" : `${gate.leaks} leaks found`}
                ok={gate.leaks === 0}
              />
              <Row
                icon="material-symbols:lock-rounded"
                label="Permission checks"
                detail={`${gate.permChecks} groups verified`}
                ok
              />
              {!okToShip && (
                <Alert severity="warning">
                  The gate needs a pass ≥ 80% and zero permission leaks before you can publish.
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
          <Button variant="contained" disabled={!okToShip} onClick={onClose}>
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
  <Stack direction="row" spacing={1.5} alignItems="center">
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
