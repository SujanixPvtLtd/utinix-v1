import { useState } from "react";
import Button from "@mui/material/Button";
import FormControlLabel from "@mui/material/FormControlLabel";
import Radio from "@mui/material/Radio";
import RadioGroup from "@mui/material/RadioGroup";
import Stack from "@mui/material/Stack";
import TextField from "@mui/material/TextField";
import Typography from "@mui/material/Typography";
import { Icon } from "@iconify/react";

export type TaskDecisionKind = "approve" | "sendBack" | "reject" | "submit";

export interface TaskDecisionBarProps {
  kind: "approval" | "input";
  choices?: string[] | undefined;
  runId?: string | undefined;
  secondApprover?: string | undefined;
  busy?: boolean;
  onDecide: (kind: TaskDecisionKind, comment: string, choice?: string) => Promise<void> | void;
}

const TaskDecisionBar = ({
  kind,
  choices,
  runId,
  busy = false,
  onDecide,
}: TaskDecisionBarProps): JSX.Element => {
  const [comment, setComment] = useState("");
  const [choice, setChoice] = useState<string>(choices?.[0] ?? "");
  const [error, setError] = useState<string | null>(null);

  const decide = (k: TaskDecisionKind): void => {
    if ((k === "sendBack" || k === "reject") && comment.trim() === "") {
      setError("Add a comment first.");
      return;
    }
    setError(null);
    void onDecide(k, comment.trim(), k === "submit" ? choice : undefined);
  };

  if (kind === "input") {
    return (
      <Stack spacing="10px">
        <Typography sx={{ fontWeight: 600, fontSize: 16 }}>Pick one</Typography>
        <RadioGroup value={choice} onChange={(e) => { setChoice(e.target.value); }}>
          {(choices ?? []).map((c) => (
            <FormControlLabel key={c} value={c} control={<Radio size="small" />} label={c} />
          ))}
        </RadioGroup>
        <Button variant="contained" disabled={busy || choice === ""} onClick={() => { decide("submit"); }}>
          Submit
        </Button>
      </Stack>
    );
  }

  return (
    <Stack spacing="10px">
      <Typography sx={{ fontWeight: 600, fontSize: 16 }}>Your decision</Typography>
      <Typography component="label" htmlFor="task-comment" sx={{ fontSize: 13, fontWeight: 600 }}>Comment</Typography>
      <TextField
        id="task-comment"
        placeholder="Optional for approve; needed to send back or reject"
        value={comment}
        onChange={(e) => {
          setComment(e.target.value);
          setError(null);
        }}
        multiline
        minRows={3}
        error={error !== null}
        helperText={error ?? undefined}
        fullWidth
      />
      <Button
        variant="contained"
        disabled={busy}
        startIcon={<Icon icon="material-symbols:check-rounded" width={18} />}
        onClick={() => { decide("approve"); }}
      >
        Approve
      </Button>
      <Button variant="outlined" disabled={busy} onClick={() => { decide("sendBack"); }}>
        Send back for changes
      </Button>
      <Button color="error" disabled={busy} sx={{ color: "var(--color-err-t)" }} onClick={() => { decide("reject"); }}>
        Reject
      </Button>
      <Typography variant="caption" sx={{ color: "text.secondary", fontSize: 12 }}>
        Your decision, with your name and comment, goes into the record{runId !== undefined ? ` for ${runId}` : ""}.
      </Typography>
    </Stack>
  );
};

export default TaskDecisionBar;
