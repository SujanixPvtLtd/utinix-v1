import { useState } from "react";
import Button from "@mui/material/Button";
import Dialog from "@mui/material/Dialog";
import DialogActions from "@mui/material/DialogActions";
import DialogContent from "@mui/material/DialogContent";
import DialogTitle from "@mui/material/DialogTitle";
import TextField from "@mui/material/TextField";

export interface RequestAccessDialogProps {
  open: boolean;
  onClose: () => void;
  onRequest: (reason: string) => Promise<void> | void;
}

const RequestAccessDialog = ({ open, onClose, onRequest }: RequestAccessDialogProps): JSX.Element => {
  const [reason, setReason] = useState("");
  return (
    <Dialog open={open} onClose={onClose} fullWidth maxWidth="sm">
      <DialogTitle sx={{ fontWeight: 700 }}>Request access</DialogTitle>
      <DialogContent>
        <TextField
          label="Why do you need access?"
          value={reason}
          onChange={(e) => { setReason(e.target.value); }}
          multiline
          minRows={3}
          fullWidth
          sx={{ mt: 1 }}
        />
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose}>Cancel</Button>
        <Button
          variant="contained"
          disabled={reason.trim().length === 0}
          onClick={() => {
            void Promise.resolve(onRequest(reason)).then(() => {
              setReason("");
              onClose();
            });
          }}
        >
          Send request
        </Button>
      </DialogActions>
    </Dialog>
  );
};

export default RequestAccessDialog;
