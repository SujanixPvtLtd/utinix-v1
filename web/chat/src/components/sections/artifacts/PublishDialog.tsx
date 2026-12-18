import { useState } from "react";
import { Icon } from "@iconify/react";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Checkbox from "@mui/material/Checkbox";
import FormControlLabel from "@mui/material/FormControlLabel";
import Radio from "@mui/material/Radio";
import TextField from "@mui/material/TextField";
import Dialog from "components/common/Dialog";
import { dialogCardSx } from "components/common/dialogStyles";
import { useAuth } from "providers/AuthProvider";

export type PublishScope = "private" | "workspace" | "org";

export interface PublishDialogProps {
  open: boolean;
  onClose: () => void;
  /** Quoted in the lead paragraph, as in the mockup. */
  artifactTitle?: string;
  onPublish: (scope: PublishScope, allowRemix: boolean) => Promise<{ url: string } | undefined>;
}

const PublishDialog = ({ open, onClose, artifactTitle, onPublish }: PublishDialogProps): JSX.Element => {
  const { workspaces, activeWorkspaceId } = useAuth();
  const workspaceName = workspaces.find((w) => w.id === activeWorkspaceId)?.name ?? "This workspace";
  const [scope, setScope] = useState<PublishScope>("workspace");
  const [allowRemix, setAllowRemix] = useState(true);
  const [result, setResult] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const what = artifactTitle === undefined ? "this artifact" : `“${artifactTitle}”`;
  const options: Array<[PublishScope, string, string]> = [
    ["private", "Only me", "Private link"],
    ["workspace", workspaceName, "Everyone in this workspace"],
    ["org", "Whole organisation", "Anyone signed in to Utinix AI"],
  ];

  const submit = async (): Promise<void> => {
    setBusy(true);
    try {
      const res = await onPublish(scope, allowRemix);
      if (res !== undefined) setResult(res.url);
    } finally {
      setBusy(false);
    }
  };

  if (result !== null) {
    const audience = scope === "private" ? "you" : scope === "org" ? "the whole organisation" : workspaceName;
    return (
      <Dialog open={open} onClose={onClose} title="Published" actions={<Button variant="contained" onClick={onClose}>Done</Button>}>
        <Box sx={{ display: "flex", alignItems: "center", gap: "10px" }}>
          <Icon icon="material-symbols:check-rounded" width={20} />
          <span>{`${what.charAt(0).toUpperCase()}${what.slice(1)} is live for ${audience}.`}</span>
        </Box>
        <Box sx={{ display: "flex", alignItems: "center", gap: "10px" }}>
          <TextField value={result} slotProps={{ htmlInput: { readOnly: true, "aria-label": "Link" } }} />
          <Button onClick={() => void navigator.clipboard.writeText(result)}>
            <Icon icon="material-symbols:content-copy-outline-rounded" width={16} />
            Copy
          </Button>
        </Box>
      </Dialog>
    );
  }

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title="Publish artifact"
      subtitle={`Publishing makes a read-only copy of ${what} that others can open. Later edits create a new version.`}
      actions={
        <>
          <Button onClick={onClose}>Cancel</Button>
          <Button variant="contained" disabled={busy} onClick={() => void submit()}>
            Publish
          </Button>
        </>
      }
    >
      <Box role="radiogroup" aria-label="Who can open it" sx={{ display: "flex", flexDirection: "column", gap: 1 }}>
        {options.map(([value, label, hint]) => (
          <Box component="label" key={value} sx={dialogCardSx}>
            <Radio size="small" name="publish-scope" checked={scope === value} onChange={() => { setScope(value); }} />
            <span>
              <Box component="b" sx={{ fontSize: 13 }}>{label}</Box>
              <Box component="span" sx={{ display: "block", fontSize: 12, color: "var(--color-text2)" }}>{hint}</Box>
            </span>
          </Box>
        ))}
      </Box>
      <FormControlLabel
        sx={{ m: 0, gap: "10px", "& .MuiCheckbox-root": { p: 0 } }}
        control={<Checkbox size="small" checked={allowRemix} onChange={(_, v) => { setAllowRemix(v); }} />}
        label="Allow viewers to remix into their own chat"
      />
    </Dialog>
  );
};

export default PublishDialog;
