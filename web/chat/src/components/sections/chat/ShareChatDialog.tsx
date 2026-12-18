import { Icon } from "@iconify/react";
import { Box, Button, MenuItem, TextField } from "@mui/material";
import { useState } from "react";
import Dialog from "components/common/Dialog";
import { useAuth } from "providers/AuthProvider";

type Scope = "invited" | "workspace" | "org";

interface Props {
  open: boolean;
  onClose: () => void;
  onShare: (scope: Scope, invitees: string[]) => Promise<string>;
}

const ShareChatDialog = ({ open, onClose, onShare }: Props): JSX.Element => {
  const { workspaces, activeWorkspaceId } = useAuth();
  const workspaceName = workspaces.find((w) => w.id === activeWorkspaceId)?.name ?? "this workspace";
  const [scope, setScope] = useState<Scope>("workspace");
  const [invitees, setInvitees] = useState("");
  const [url, setUrl] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const close = (): void => {
    setUrl(null);
    setInvitees("");
    onClose();
  };

  const submit = async (): Promise<void> => {
    setBusy(true);
    try {
      const names = invitees.split(/[,\n]/).map((s) => s.trim()).filter(Boolean);
      setUrl(await onShare(scope, names));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Dialog
      open={open}
      onClose={close}
      title="Share chat"
      subtitle="People you share with can read this chat up to now. New messages stay private."
      actions={
        <>
          <Button onClick={close}>{url === null ? "Cancel" : "Done"}</Button>
          <Button variant="contained" onClick={() => void submit()} disabled={busy}>
            Share
          </Button>
        </>
      }
    >
      <TextField select label="Who can open the link" value={scope} onChange={(e) => { setScope(e.target.value as Scope); }}>
        <MenuItem value="invited">Only people I invite</MenuItem>
        <MenuItem value="workspace">{`Everyone in ${workspaceName}`}</MenuItem>
        <MenuItem value="org">Anyone in the organisation</MenuItem>
      </TextField>
      <TextField
        label="Invite people"
        placeholder="Name or email, e.g. Arjun Kumar"
        value={invitees}
        onChange={(e) => { setInvitees(e.target.value); }}
      />
      {url !== null && (
        <Box sx={{ display: "flex", alignItems: "center", gap: "10px" }}>
          <TextField value={url} slotProps={{ htmlInput: { readOnly: true, "aria-label": "Share link" } }} />
          <Button onClick={() => void navigator.clipboard.writeText(url)}>
            <Icon icon="material-symbols:link-rounded" width={16} />
            Copy link
          </Button>
        </Box>
      )}
    </Dialog>
  );
};

export default ShareChatDialog;
