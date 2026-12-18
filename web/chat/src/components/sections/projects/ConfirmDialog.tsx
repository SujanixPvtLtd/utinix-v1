import { useState } from "react";
import Button from "@mui/material/Button";
import Typography from "@mui/material/Typography";
import Dialog from "components/common/Dialog";

export interface ConfirmDialogProps {
  open: boolean;
  title: string;
  body: string;
  confirmLabel: string;
  danger?: boolean;
  onClose: () => void;
  onConfirm: () => Promise<void> | void;
}

const ConfirmDialog = ({
  open,
  title,
  body,
  confirmLabel,
  danger = true,
  onClose,
  onConfirm,
}: ConfirmDialogProps): JSX.Element => {
  const [busy, setBusy] = useState(false);
  const run = async (): Promise<void> => {
    setBusy(true);
    try {
      await onConfirm();
      onClose();
    } finally {
      setBusy(false);
    }
  };
  return (
    <Dialog
      open={open}
      onClose={onClose}
      title={title}
      actions={
        <>
          <Button onClick={onClose}>Cancel</Button>
          <Button variant="contained" color={danger ? "error" : "primary"} disabled={busy} onClick={() => void run()}>
            {confirmLabel}
          </Button>
        </>
      }
    >
      <Typography sx={{ fontSize: 15, color: "var(--color-text2)" }}>{body}</Typography>
    </Dialog>
  );
};

export default ConfirmDialog;
