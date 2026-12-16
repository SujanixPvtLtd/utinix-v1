import { useState } from "react";
import Autocomplete from "@mui/material/Autocomplete";
import Button from "@mui/material/Button";
import Dialog from "@mui/material/Dialog";
import DialogActions from "@mui/material/DialogActions";
import DialogContent from "@mui/material/DialogContent";
import DialogTitle from "@mui/material/DialogTitle";
import FormControl from "@mui/material/FormControl";
import InputLabel from "@mui/material/InputLabel";
import MenuItem from "@mui/material/MenuItem";
import Select from "@mui/material/Select";
import Stack from "@mui/material/Stack";
import TextField from "@mui/material/TextField";

export interface ShareInvitee {
  id: string;
  name: string;
}

export interface ShareArtifactDialogProps {
  open: boolean;
  onClose: () => void;
  candidates: ShareInvitee[];
  onShare: (
    invitees: ShareInvitee[],
    permission: "view" | "comment" | "edit",
  ) => Promise<{ url: string } | void>;
}

const ShareArtifactDialog = ({
  open,
  onClose,
  candidates,
  onShare,
}: ShareArtifactDialogProps): JSX.Element => {
  const [selected, setSelected] = useState<ShareInvitee[]>([]);
  const [permission, setPermission] = useState<"view" | "comment" | "edit">("view");
  const [url, setUrl] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const submit = async (): Promise<void> => {
    setBusy(true);
    try {
      const res = await onShare(selected, permission);
      if (res && "url" in res) setUrl(res.url);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Dialog open={open} onClose={onClose} fullWidth maxWidth="sm">
      <DialogTitle sx={{ fontWeight: 700 }}>Share artifact</DialogTitle>
      <DialogContent>
        <Stack spacing={2} sx={{ mt: 1 }}>
          <Autocomplete
            multiple
            options={candidates}
            value={selected}
            onChange={(_, v) => setSelected(v)}
            getOptionLabel={(o) => o.name}
            renderInput={(params) => (
              <TextField {...params} label="Invite people" placeholder="Name or email" />
            )}
          />
          <FormControl fullWidth>
            <InputLabel>Permission</InputLabel>
            <Select
              label="Permission"
              value={permission}
              onChange={(e) => setPermission(e.target.value as "view" | "comment" | "edit")}
            >
              <MenuItem value="view">View</MenuItem>
              <MenuItem value="comment">View + comment</MenuItem>
              <MenuItem value="edit">Edit</MenuItem>
            </Select>
          </FormControl>
          {url !== null && (
            <TextField variant="outlined" label="Share link" value={url} slotProps={{ input: { readOnly: true } }} fullWidth />
          )}
        </Stack>
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose}>Close</Button>
        <Button
          variant="contained"
          disabled={busy || selected.length === 0}
          onClick={() => void submit()}
        >
          Share
        </Button>
      </DialogActions>
    </Dialog>
  );
};

export default ShareArtifactDialog;
