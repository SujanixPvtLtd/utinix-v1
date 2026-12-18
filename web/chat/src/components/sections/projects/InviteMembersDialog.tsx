import { useState } from "react";
import { Icon } from "@iconify/react";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Checkbox from "@mui/material/Checkbox";
import MenuItem from "@mui/material/MenuItem";
import TextField from "@mui/material/TextField";
import AvatarBubble from "components/common/AvatarBubble";
import Dialog from "components/common/Dialog";
import { dialogListSx, dialogRowSx, dialogSearchSx } from "components/common/dialogStyles";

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
  /** Shown in the title, "Invite to <project>", as in the mockup. */
  projectName?: string;
  onInvite: (userIds: string[], role: "owner" | "editor" | "chatter") => Promise<void> | void;
}

const InviteMembersDialog = ({
  open,
  onClose,
  candidates,
  projectName,
  onInvite,
}: InviteMembersDialogProps): JSX.Element => {
  const [selected, setSelected] = useState<string[]>([]);
  const [q, setQ] = useState("");
  const [role, setRole] = useState<"editor" | "chatter">("chatter");
  const [submitting, setSubmitting] = useState(false);
  const shown = candidates.filter((u) => `${u.name} ${u.dept ?? ""}`.toLowerCase().includes(q.trim().toLowerCase()));

  const submit = async (): Promise<void> => {
    if (selected.length === 0) return;
    setSubmitting(true);
    try {
      await onInvite(selected, role);
      setSelected([]);
      onClose();
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title={projectName === undefined ? "Invite people" : `Invite to ${projectName}`}
      actions={
        <>
          <Button onClick={onClose}>Cancel</Button>
          <Button variant="contained" onClick={() => void submit()} disabled={submitting || selected.length === 0}>
            Send invites
          </Button>
        </>
      }
    >
      <Box sx={dialogSearchSx}>
        <Icon icon="material-symbols:search-rounded" width={18} />
        <input
          autoFocus
          value={q}
          placeholder="Search people or groups"
          aria-label="Search people or groups"
          onChange={(e) => { setQ(e.target.value); }}
        />
      </Box>
      <Box sx={{ ...dialogListSx, maxHeight: 280 }}>
        {shown.map((u) => (
          <Box component="label" key={u.id} sx={dialogRowSx}>
            <Checkbox
              size="small"
              checked={selected.includes(u.id)}
              onChange={(_, on) => { setSelected((s) => (on ? [...s, u.id] : s.filter((x) => x !== u.id))); }}
            />
            <AvatarBubble name={u.name} />
            <Box sx={{ flex: 1, minWidth: 0 }}>
              <Box>{u.name}</Box>
              {u.dept !== undefined && <Box sx={{ fontSize: 12, color: "var(--color-text2)" }}>{u.dept}</Box>}
            </Box>
          </Box>
        ))}
        {shown.length === 0 && <Box sx={{ ...dialogRowSx, cursor: "default", color: "var(--color-text2)" }}>No one matches.</Box>}
      </Box>
      <TextField select label="Role" value={role} onChange={(e) => { setRole(e.target.value as "editor" | "chatter"); }}>
        <MenuItem value="chatter">Can chat</MenuItem>
        <MenuItem value="editor">Can edit</MenuItem>
      </TextField>
    </Dialog>
  );
};

export default InviteMembersDialog;
