import { Button, TextField } from "@mui/material";
import { useEffect, useState } from "react";
import Dialog from "components/common/Dialog";

interface Props {
  open: boolean;
  initial: string;
  onClose: () => void;
  onSubmit: (title: string) => void;
}

const RenameChatDialog = ({ open, initial, onClose, onSubmit }: Props): JSX.Element => {
  const [value, setValue] = useState(initial);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- sync the draft to the chat title each time the dialog opens
    if (open) setValue(initial);
  }, [open, initial]);
  return (
    <Dialog
      open={open}
      onClose={onClose}
      title="Rename chat"
      actions={
        <>
          <Button onClick={onClose}>Cancel</Button>
          <Button
            variant="contained"
            onClick={() => {
              onSubmit(value.trim() || initial);
              onClose();
            }}
            disabled={value.trim().length === 0}
          >
            Save
          </Button>
        </>
      }
    >
      <TextField
        autoFocus
        fullWidth
        size="small"
        value={value}
        onChange={(e) => { setValue(e.target.value); }}
        placeholder="Chat title"
      />
    </Dialog>
  );
};

export default RenameChatDialog;
