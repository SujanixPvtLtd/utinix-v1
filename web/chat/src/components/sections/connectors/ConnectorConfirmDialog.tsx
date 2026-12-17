import { useState } from "react";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import CircularProgress from "@mui/material/CircularProgress";
import Dialog from "@mui/material/Dialog";
import DialogActions from "@mui/material/DialogActions";
import DialogContent from "@mui/material/DialogContent";
import DialogTitle from "@mui/material/DialogTitle";
import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";
import { Icon } from "@iconify/react";

export type ConfirmMode = "connect" | "disconnect";

export interface ConnectorConfirmDialogProps {
  mode: ConfirmMode | null;
  name: string;
  capabilities: string[];
  onClose: () => void;
  onConfirm: (mode: ConfirmMode) => Promise<void>;
}

const ConnectorConfirmDialog = ({
  mode,
  name,
  capabilities,
  onClose,
  onConfirm,
}: ConnectorConfirmDialogProps): JSX.Element => {
  const [phase, setPhase] = useState<"ask" | "working" | "done">("ask");

  const close = (): void => {
    setPhase("ask");
    onClose();
  };

  const go = async (): Promise<void> => {
    if (mode === null) return;
    if (mode === "disconnect") {
      await onConfirm(mode);
      close();
      return;
    }
    setPhase("working");
    await new Promise<void>((r) => setTimeout(r, 1200));
    await onConfirm(mode);
    setPhase("done");
  };

  return (
    <Dialog open={mode !== null} onClose={close} fullWidth maxWidth="xs">
      <DialogTitle sx={{ fontWeight: 700 }}>
        {mode === "disconnect" ? `Disconnect ${name}?` : `Connect ${name}`}
      </DialogTitle>
      <DialogContent>
        {mode === "disconnect" && (
          <Typography variant="body2" sx={{ color: "text.secondary" }}>
            Chats won’t be able to use it until you connect again. Past answers are kept.
          </Typography>
        )}
        {mode === "connect" && phase === "ask" && (
          <Stack spacing={1}>
            <Typography variant="body2" sx={{ color: "text.secondary" }}>Utinix AI will be able to:</Typography>
            <Box component="ul" sx={{ m: 0, pl: 2.5, fontSize: 14 }}>
              {capabilities.map((c) => <li key={c}>{c}</li>)}
            </Box>
            <Typography variant="caption" sx={{ color: "text.disabled" }}>
              You can change tool permissions or disconnect at any time.
            </Typography>
          </Stack>
        )}
        {mode === "connect" && phase === "working" && (
          <Stack direction="row" spacing={1.5} sx={{ alignItems: "center" }}>
            <CircularProgress size={18} />
            <Typography variant="body2">Signing in with your organisation account…</Typography>
          </Stack>
        )}
        {mode === "connect" && phase === "done" && (
          <Stack spacing={0.5}>
            <Stack direction="row" spacing={1} sx={{ alignItems: "center", color: "var(--color-ok-t)" }}>
              <Icon icon="material-symbols:check-circle-rounded" width={20} />
              <Typography sx={{ fontWeight: 600 }}>{name} is connected</Typography>
            </Stack>
            <Typography variant="body2" sx={{ color: "text.secondary" }}>
              It’s now available in the tools menu of every chat.
            </Typography>
          </Stack>
        )}
      </DialogContent>
      <DialogActions>
        {phase === "done" ? (
          <Button variant="contained" onClick={close}>Done</Button>
        ) : (
          <>
            <Button onClick={close} disabled={phase === "working"}>Cancel</Button>
            {mode === "disconnect" ? (
              <Button color="error" variant="contained" onClick={() => void go()}>Disconnect</Button>
            ) : (
              <Button variant="contained" disabled={phase === "working"} onClick={() => void go()}>
                Continue with single sign-on
              </Button>
            )}
          </>
        )}
      </DialogActions>
    </Dialog>
  );
};

export default ConnectorConfirmDialog;
