import { useState } from "react";
import { Icon } from "@iconify/react";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import TextField from "@mui/material/TextField";
import Dialog from "components/common/Dialog";

export interface SuggestDocDialogProps {
  open: boolean;
  onClose: () => void;
  /** Named in the lead paragraph, as in the mockup. */
  ownerName?: string;
  collectionName?: string;
  onSuggest: (file: File | null, reason: string) => Promise<void> | void;
}

const SuggestDocDialog = ({ open, onClose, ownerName, collectionName, onSuggest }: SuggestDocDialogProps): JSX.Element => {
  const [file, setFile] = useState<File | null>(null);
  const [reason, setReason] = useState("");
  const who = ownerName !== undefined && collectionName !== undefined ? `${ownerName} owns ${collectionName} and` : "The collection owner";

  const submit = async (): Promise<void> => {
    if (file === null) return;
    await onSuggest(file, reason);
    setFile(null);
    setReason("");
    onClose();
  };

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title="Suggest a document"
      subtitle={`${who} will review it. Lens reads it first so they see how cleanly it was read.`}
      actions={
        <>
          <Button onClick={onClose}>Cancel</Button>
          <Button variant="contained" disabled={file === null} onClick={() => void submit()}>
            Send for review
          </Button>
        </>
      }
    >
      <Box
        component="label"
        sx={{
          display: "flex",
          alignItems: "center",
          gap: "14px",
          p: "14px",
          border: "1.5px dashed var(--color-line2)",
          borderRadius: "14px",
          cursor: "pointer",
          "&:focus-within": { borderColor: "var(--color-primary)" },
        }}
      >
        <input type="file" style={{ position: "absolute", opacity: 0, width: 1, height: 1 }} onChange={(e) => { setFile(e.target.files?.[0] ?? null); }} />
        <Box sx={{ width: 40, height: 40, borderRadius: "10px", flex: "none", display: "flex", alignItems: "center", justifyContent: "center", bgcolor: "var(--color-primary-l)", color: "var(--color-primary-t)" }}>
          <Icon icon="material-symbols:upload-rounded" width={20} />
        </Box>
        <Box component="b" sx={{ fontSize: 13 }}>{file === null ? "Choose a file" : file.name}</Box>
      </Box>
      <TextField
        label="Why should it be in this collection?"
        placeholder="e.g. Latest HRA rates - the collection still has the 2023 table"
        value={reason}
        onChange={(e) => { setReason(e.target.value); }}
        multiline
        minRows={3}
      />
    </Dialog>
  );
};

export default SuggestDocDialog;
