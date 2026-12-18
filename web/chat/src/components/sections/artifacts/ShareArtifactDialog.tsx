import { useState } from "react";
import Autocomplete from "@mui/material/Autocomplete";
import Button from "@mui/material/Button";
import Box from "@mui/material/Box";
import MenuItem from "@mui/material/MenuItem";
import TextField from "@mui/material/TextField";
import { Icon } from "@iconify/react";
import Dialog from "components/common/Dialog";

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
  ) => Promise<{ url: string } | undefined>;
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
      if (res !== undefined) setUrl(res.url);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title="Share artifact"
      actions={
        <>
          <Button onClick={onClose}>Cancel</Button>
          <Button variant="contained" disabled={busy || selected.length === 0} onClick={() => void submit()}>
            Share
          </Button>
        </>
      }
    >
      <Autocomplete
        multiple
        options={candidates}
        value={selected}
        onChange={(_, v) => { setSelected(v); }}
        getOptionLabel={(o) => o.name}
        renderInput={(params) => <TextField {...params} label="Add people" placeholder="Name or email" />}
      />
      <TextField select label="They can" value={permission} onChange={(e) => { setPermission(e.target.value as "view" | "comment" | "edit"); }}>
        <MenuItem value="view">View</MenuItem>
        <MenuItem value="comment">View and comment</MenuItem>
        <MenuItem value="edit">Edit (creates a new version)</MenuItem>
      </TextField>
      {url !== null && (
        <Box sx={{ display: "flex", alignItems: "center", gap: "10px" }}>
          <TextField value={url} slotProps={{ htmlInput: { readOnly: true, "aria-label": "Share link" } }} />
          <Button onClick={() => void navigator.clipboard.writeText(url)}>
            <Icon icon="material-symbols:link-rounded" width={16} />
            Copy
          </Button>
        </Box>
      )}
    </Dialog>
  );
};

export default ShareArtifactDialog;
