import { Button, Typography } from "@mui/material";
import Dialog from "components/common/Dialog";

interface Props {
  open: boolean;
  title: string;
  text: string;
  confirmLabel: string;
  danger?: boolean;
  onClose: () => void;
  onConfirm: () => void;
}

const ConfirmDialog = ({ open, title, text, confirmLabel, danger = true, onClose, onConfirm }: Props): JSX.Element => (
  <Dialog
    open={open}
    onClose={onClose}
    title={title}
    actions={
      <>
        <Button onClick={onClose}>Cancel</Button>
        <Button
          variant="contained"
          color={danger ? "error" : "primary"}
          onClick={() => {
            onConfirm();
            onClose();
          }}
        >
          {confirmLabel}
        </Button>
      </>
    }
  >
    <Typography variant="body2" color="text.secondary">
      {text}
    </Typography>
  </Dialog>
);

export default ConfirmDialog;
