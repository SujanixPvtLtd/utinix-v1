import { Checkbox, FormControlLabel, Stack, TextField, Typography, Button } from "@mui/material";
import { useState } from "react";
import { useChat } from "providers/ChatProvider";
import Dialog from "components/common/Dialog";

// Codes are snake_case: Vault accepts only ^[a-z][a-z_]{0,39}$ as a feedback reason.
export const FEEDBACK_REASONS: Array<[string, string]> = [
  ["not_accurate", "Not accurate"],
  ["not_helpful", "Not helpful"],
  ["too_long", "Too long"],
  ["unclear", "Unclear or hard to follow"],
  ["safety", "Safety concern"],
  ["other", "Other"],
];

const FeedbackModal = (): JSX.Element | null => {
  const { openFeedback, closeFeedbackModal, submitFeedback } = useChat();
  const [selected, setSelected] = useState<string[]>([]);
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);

  if (!openFeedback) return null;

  const toggle = (k: string): void => {
    setSelected((prev) => (prev.includes(k) ? prev.filter((x) => x !== k) : [...prev, k]));
  };

  const submit = async (): Promise<void> => {
    setBusy(true);
    await submitFeedback(openFeedback.mid, { thumb: openFeedback.thumb, reasons: selected, note });
    setBusy(false);
    setSelected([]);
    setNote("");
    closeFeedbackModal();
  };

  return (
    <Dialog
      open
      onClose={closeFeedbackModal}
      title={openFeedback.thumb === "up" ? "Tell us what worked" : "Help us improve"}
      subtitle="Your feedback trains the Proof gates; no raw user text is kept."
      actions={
        <>
          <Button onClick={closeFeedbackModal} disabled={busy}>
            Cancel
          </Button>
          <Button variant="contained" onClick={() => void submit()} disabled={busy}>
            Send
          </Button>
        </>
      }
    >
      <Stack spacing={1.5}>
        <Stack>
          {FEEDBACK_REASONS.map(([k, label]) => (
            <FormControlLabel
              key={k}
              control={<Checkbox size="small" checked={selected.includes(k)} onChange={() => { toggle(k); }} />}
              label={<Typography variant="body2">{label}</Typography>}
            />
          ))}
        </Stack>
        <TextField
          multiline
          minRows={3}
          maxRows={6}
          value={note}
          onChange={(e) => { setNote(e.target.value); }}
          placeholder="Optional: anything else we should know"
          variant="outlined"
          size="small"
        />
      </Stack>
    </Dialog>
  );
};

export default FeedbackModal;
