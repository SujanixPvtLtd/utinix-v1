import { Icon } from "@iconify/react";
import { Button, FormControlLabel, Radio, RadioGroup, Stack, TextField, Typography } from "@mui/material";
import { useState } from "react";
import Dialog from "components/common/Dialog";
import { copyText } from "lib/clipboard";

interface Props {
  open: boolean;
  onClose: () => void;
  onShare: (scope: "invited" | "workspace" | "org", invitees: string[]) => Promise<string>;
}

const ShareChatDialog = ({ open, onClose, onShare }: Props): JSX.Element => {
  const [scope, setScope] = useState<"invited" | "workspace" | "org">("invited");
  const [invitees, setInvitees] = useState("");
  const [url, setUrl] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState(false);

  const submit = async (): Promise<void> => {
    setBusy(true);
    const result = await onShare(
      scope,
      invitees
        .split(/[,\n]/)
        .map((s) => s.trim())
        .filter(Boolean),
    );
    setUrl(result);
    setBusy(false);
  };

  return (
    <Dialog
      open={open}
      onClose={() => {
        setUrl(null);
        setInvitees("");
        onClose();
      }}
      title="Share chat"
      actions={
        <>
          <Button onClick={onClose}>Close</Button>
          <Button variant="contained" onClick={() => void submit()} disabled={busy}>
            Create link
          </Button>
        </>
      }
    >
      <Stack spacing={1.5}>
        <RadioGroup value={scope} onChange={(e) => { setScope(e.target.value as "invited" | "workspace" | "org"); }}>
          <FormControlLabel value="invited" control={<Radio size="small" />} label="Invited only" />
          <FormControlLabel value="workspace" control={<Radio size="small" />} label="Everyone in this workspace" />
          <FormControlLabel value="org" control={<Radio size="small" />} label="Entire organisation" />
        </RadioGroup>
        {scope === "invited" ? (
          <TextField
            multiline
            minRows={2}
            label="Email or name"
            value={invitees}
            onChange={(e) => { setInvitees(e.target.value); }}
            helperText="Separate by comma or newline"
          />
        ) : null}
        {url ? (
          <Stack
            direction="row"
            spacing={1}
            sx={{ alignItems: "center", p: 1, border: "1px solid var(--color-line)", borderRadius: 2 }}
          >
            <Typography variant="body2" sx={{ flex: 1, fontFamily: "var(--font-mono)", overflowX: "auto" }}>
              {url}
            </Typography>
            <Button
              size="small"
              startIcon={<Icon icon="material-symbols:content-copy-outline-rounded" width={16} />}
              onClick={() => void copyText(url).then(setCopied)}
            >
              {copied ? "Copied" : "Copy"}
            </Button>
          </Stack>
        ) : null}
      </Stack>
    </Dialog>
  );
};

export default ShareChatDialog;
