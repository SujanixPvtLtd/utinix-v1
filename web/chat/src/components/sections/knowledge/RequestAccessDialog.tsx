import { useState } from "react";
import Button from "@mui/material/Button";
import TextField from "@mui/material/TextField";
import Dialog from "components/common/Dialog";

export interface RequestAccessDialogProps {
  open: boolean;
  onClose: () => void;
  onRequest: (reason: string) => Promise<void> | void;
}

const RequestAccessDialog = ({ open, onClose, onRequest }: RequestAccessDialogProps): JSX.Element => {
  const [reason, setReason] = useState("");
  return (
    <Dialog
      open={open}
      onClose={onClose}
      title="Request access"
      actions={
        <>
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
        </>
      }
    >
      <TextField
        label="Why do you need access?"
        value={reason}
        onChange={(e) => { setReason(e.target.value); }}
        multiline
        minRows={3}
      />
    </Dialog>
  );
};

export default RequestAccessDialog;
