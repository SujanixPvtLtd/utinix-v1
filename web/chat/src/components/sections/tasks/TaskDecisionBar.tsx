import { useState } from "react";
import Button from "@mui/material/Button";
import Dialog from "@mui/material/Dialog";
import DialogActions from "@mui/material/DialogActions";
import DialogContent from "@mui/material/DialogContent";
import DialogTitle from "@mui/material/DialogTitle";
import Stack from "@mui/material/Stack";
import TextField from "@mui/material/TextField";

export type TaskDecisionKind = "approve" | "sendBack" | "reject" | "submit";

export interface TaskDecisionBarProps {
  kind: "approval" | "input";
  onDecide: (kind: TaskDecisionKind, comment?: string) => Promise<void> | void;
}

const TaskDecisionBar = ({ kind, onDecide }: TaskDecisionBarProps): JSX.Element => {
  const [open, setOpen] = useState<null | TaskDecisionKind>(null);
  const [comment, setComment] = useState("");

  const confirm = async (): Promise<void> => {
    if (open === null) return;
    await onDecide(open, comment);
    setOpen(null);
    setComment("");
  };

  if (kind === "input") {
    return (
      <Stack direction="row" justifyContent="flex-end" spacing={1} sx={{ mt: 2 }}>
        <Button onClick={() => void onDecide("submit")} variant="contained">
          Submit
        </Button>
      </Stack>
    );
  }

  return (
    <Stack direction="row" justifyContent="flex-end" spacing={1} sx={{ mt: 2 }}>
      <Button color="error" onClick={() => setOpen("reject")}>Reject</Button>
      <Button onClick={() => setOpen("sendBack")}>Send back</Button>
      <Button variant="contained" onClick={() => void onDecide("approve")}>
        Approve
      </Button>

      <Dialog open={open !== null} onClose={() => setOpen(null)} fullWidth maxWidth="sm">
        <DialogTitle sx={{ fontWeight: 700 }}>
          {open === "reject" ? "Reject task" : "Send back for changes"}
        </DialogTitle>
        <DialogContent>
          <TextField
            label="Comment"
            value={comment}
            onChange={(e) => setComment(e.target.value)}
            multiline
            minRows={3}
            fullWidth
            sx={{ mt: 1 }}
          />
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setOpen(null)}>Cancel</Button>
          <Button
            variant="contained"
            color={open === "reject" ? "error" : "primary"}
            onClick={() => void confirm()}
            disabled={comment.trim() === ""}
          >
            Confirm
          </Button>
        </DialogActions>
      </Dialog>
    </Stack>
  );
};

export default TaskDecisionBar;
