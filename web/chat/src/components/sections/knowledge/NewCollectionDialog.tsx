import { useState } from "react";
import Button from "@mui/material/Button";
import MenuItem from "@mui/material/MenuItem";
import Stack from "@mui/material/Stack";
import TextField from "@mui/material/TextField";
import Dialog from "components/common/Dialog";
import type { KnowledgeCreate } from "services/api/knowledge";

const DEPTS = ["Billing Operations", "Commercial", "Revenue", "Field Operations", "HR", "Legal", "IT"];

export interface NewCollectionDialogProps {
  open: boolean;
  onClose: () => void;
  onCreate: (values: KnowledgeCreate) => Promise<void> | void;
}

const NewCollectionDialog = ({ open, onClose, onCreate }: NewCollectionDialogProps): JSX.Element => {
  const [name, setName] = useState("");
  const [dept, setDept] = useState(DEPTS[0] ?? "");
  const [sensitivity, setSensitivity] = useState<KnowledgeCreate["sensitivity"]>("internal");
  const [busy, setBusy] = useState(false);
  const invalid = name.trim() === "";

  const submit = async (): Promise<void> => {
    if (invalid) return;
    setBusy(true);
    try {
      await onCreate({ name: name.trim(), dept, sensitivity });
      setName("");
      onClose();
    } finally {
      setBusy(false);
    }
  };

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title="New collection"
      subtitle="You become the owner. Add documents once it is created."
      actions={
        <>
          <Button onClick={onClose}>Cancel</Button>
          <Button variant="contained" disabled={invalid || busy} onClick={() => void submit()}>
            Create collection
          </Button>
        </>
      }
    >
      <Stack spacing={2} sx={{ pt: 1 }}>
        <TextField label="Name" placeholder="e.g. Metering regulations" autoFocus value={name} onChange={(e) => { setName(e.target.value); }} />
        <TextField select label="Department" value={dept} onChange={(e) => { setDept(e.target.value); }}>
          {DEPTS.map((d) => <MenuItem key={d} value={d}>{d}</MenuItem>)}
        </TextField>
        <TextField select label="Sensitivity" value={sensitivity} onChange={(e) => { setSensitivity(e.target.value as KnowledgeCreate["sensitivity"]); }}>
          <MenuItem value="internal">Internal</MenuItem>
          <MenuItem value="restricted">Restricted</MenuItem>
        </TextField>
      </Stack>
    </Dialog>
  );
};

export default NewCollectionDialog;
