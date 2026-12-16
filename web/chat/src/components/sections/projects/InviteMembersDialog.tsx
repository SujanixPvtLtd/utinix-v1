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

export interface InviteUserRef {
  id: string;
  name: string;
  email?: string;
  dept?: string;
}

export interface InviteMembersDialogProps {
  open: boolean;
  onClose: () => void;
  candidates: InviteUserRef[];
  onInvite: (userIds: string[], role: "owner" | "editor" | "chatter") => Promise<void> | void;
}

const InviteMembersDialog = ({
  open,
  onClose,
  candidates,
  onInvite,
}: InviteMembersDialogProps): JSX.Element => {
  const [selected, setSelected] = useState<InviteUserRef[]>([]);
  const [role, setRole] = useState<"owner" | "editor" | "chatter">("chatter");
  const [submitting, setSubmitting] = useState(false);

  const submit = async (): Promise<void> => {
    if (selected.length === 0) return;
    setSubmitting(true);
    try {
      await onInvite(
        selected.map((u) => u.id),
        role,
      );
      setSelected([]);
      onClose();
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Dialog open={open} onClose={onClose} fullWidth maxWidth="sm">
      <DialogTitle sx={{ fontWeight: 700 }}>Invite members</DialogTitle>
      <DialogContent>
        <Stack spacing={2} sx={{ mt: 1 }}>
          <Autocomplete
            multiple
            options={candidates}
            value={selected}
            onChange={(_, value) => setSelected(value)}
            getOptionLabel={(opt) => opt.name}
            isOptionEqualToValue={(a, b) => a.id === b.id}
            renderInput={(params) => (
              <TextField {...params} label="People or groups" placeholder="Search by name or group" />
            )}
          />
          <FormControl fullWidth>
            <InputLabel>Role</InputLabel>
            <Select
              label="Role"
              value={role}
              onChange={(e) => setRole(e.target.value as "owner" | "editor" | "chatter")}
            >
              <MenuItem value="owner">Owner</MenuItem>
              <MenuItem value="editor">Can edit</MenuItem>
              <MenuItem value="chatter">Can chat</MenuItem>
            </Select>
          </FormControl>
        </Stack>
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose}>Cancel</Button>
        <Button
          variant="contained"
          onClick={() => void submit()}
          disabled={submitting || selected.length === 0}
        >
          Send invites
        </Button>
      </DialogActions>
    </Dialog>
  );
};

export default InviteMembersDialog;
