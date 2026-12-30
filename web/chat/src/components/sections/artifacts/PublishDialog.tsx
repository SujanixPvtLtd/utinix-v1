import { useState } from "react";
import Button from "@mui/material/Button";
import Dialog from "@mui/material/Dialog";
import DialogActions from "@mui/material/DialogActions";
import DialogContent from "@mui/material/DialogContent";
import DialogTitle from "@mui/material/DialogTitle";
import FormControl from "@mui/material/FormControl";
import FormControlLabel from "@mui/material/FormControlLabel";
import InputLabel from "@mui/material/InputLabel";
import MenuItem from "@mui/material/MenuItem";
import Select from "@mui/material/Select";
import Stack from "@mui/material/Stack";
import Switch from "@mui/material/Switch";
import TextField from "@mui/material/TextField";
import { copyText } from "lib/clipboard";

export type PublishScope = "private" | "workspace" | "org";

export interface PublishDialogProps {
  open: boolean;
  onClose: () => void;
  onPublish: (scope: PublishScope, allowRemix: boolean) => Promise<{ url: string } | undefined>;
}

const PublishDialog = ({ open, onClose, onPublish }: PublishDialogProps): JSX.Element => {
  const [scope, setScope] = useState<PublishScope>("workspace");
  const [allowRemix, setAllowRemix] = useState(true);
  const [result, setResult] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState(false);

  const submit = async (): Promise<void> => {
    setBusy(true);
    try {
      const res = await onPublish(scope, allowRemix);
      if (res !== undefined) setResult(res.url);
    } finally {
      setBusy(false);
    }
  };

  const copy = async (): Promise<void> => {
    if (result === null) return;
    setCopied(await copyText(result));
  };

  return (
    <Dialog open={open} onClose={onClose} fullWidth maxWidth="sm">
      <DialogTitle sx={{ fontWeight: 700 }}>Publish artifact</DialogTitle>
      <DialogContent>
        <Stack spacing={2} sx={{ mt: 1 }}>
          <FormControl fullWidth>
            <InputLabel>Scope</InputLabel>
            <Select label="Scope" value={scope} onChange={(e) => { setScope(e.target.value); }}>
              <MenuItem value="private">Only me</MenuItem>
              <MenuItem value="workspace">Everyone in this workspace</MenuItem>
              <MenuItem value="org">Everyone in the organisation</MenuItem>
            </Select>
          </FormControl>
          <FormControlLabel
            control={<Switch checked={allowRemix} onChange={(_, v) => { setAllowRemix(v); }} />}
            label="Allow others to remix this artifact"
          />
          {result !== null && (
            <Stack direction="row" spacing={1}>
              <TextField variant="outlined" value={result} fullWidth slotProps={{ input: { readOnly: true } }} label="Share link" />
              <Button onClick={() => void copy()}>{copied ? "Copied" : "Copy"}</Button>
            </Stack>
          )}
        </Stack>
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose}>Close</Button>
        <Button variant="contained" disabled={busy || result !== null} onClick={() => void submit()}>
          Publish
        </Button>
      </DialogActions>
    </Dialog>
  );
};

export default PublishDialog;
