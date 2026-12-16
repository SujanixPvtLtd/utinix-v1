import { useState } from "react";
import { Icon } from "@iconify/react";
import Avatar from "@mui/material/Avatar";
import Button from "@mui/material/Button";
import IconButton from "@mui/material/IconButton";
import MenuItem from "@mui/material/MenuItem";
import Paper from "@mui/material/Paper";
import Select from "@mui/material/Select";
import Stack from "@mui/material/Stack";
import Table from "@mui/material/Table";
import TableBody from "@mui/material/TableBody";
import TableCell from "@mui/material/TableCell";
import TableContainer from "@mui/material/TableContainer";
import TableHead from "@mui/material/TableHead";
import TableRow from "@mui/material/TableRow";
import Typography from "@mui/material/Typography";
import InviteMembersDialog, {
  type InviteUserRef,
} from "components/sections/projects/InviteMembersDialog";

export interface ProjectMember {
  id: string;
  name: string;
  short?: string;
  email?: string;
  dept?: string;
  role: "owner" | "editor" | "chatter";
}

export interface ProjectMembersProps {
  members: ProjectMember[];
  candidates: InviteUserRef[];
  onRoleChange: (id: string, role: ProjectMember["role"]) => void;
  onRemove: (id: string) => void;
  onInvite: (ids: string[], role: ProjectMember["role"]) => Promise<void> | void;
}

const ProjectMembers = ({
  members,
  candidates,
  onRoleChange,
  onRemove,
  onInvite,
}: ProjectMembersProps): JSX.Element => {
  const [open, setOpen] = useState(false);

  return (
    <Stack spacing={3}>
      <Stack direction="row" justifyContent="space-between" alignItems="center">
        <Typography variant="subtitle1" sx={{ fontWeight: 600 }}>
          {members.length} member{members.length === 1 ? "" : "s"}
        </Typography>
        <Button
          variant="contained"
          startIcon={<Icon icon="material-symbols:person-add-rounded" width={18} />}
          onClick={() => setOpen(true)}
        >
          Invite
        </Button>
      </Stack>

      <Paper elevation={0} sx={{ borderRadius: 3, border: "1px solid var(--color-line)", overflow: "hidden" }}>
        <TableContainer>
          <Table size="small">
            <TableHead>
              <TableRow>
                <TableCell>Name</TableCell>
                <TableCell>Role</TableCell>
                <TableCell align="right">Actions</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {members.map((m) => (
                <TableRow key={m.id} hover>
                  <TableCell>
                    <Stack direction="row" spacing={1.5} alignItems="center">
                      <Avatar sx={{ width: 28, height: 28, fontSize: 11 }}>{m.short ?? m.name.slice(0, 2)}</Avatar>
                      <Stack>
                        <Typography variant="body2" sx={{ fontWeight: 500 }}>{m.name}</Typography>
                        {m.dept !== undefined && (
                          <Typography variant="caption" sx={{ color: "text.secondary" }}>{m.dept}</Typography>
                        )}
                      </Stack>
                    </Stack>
                  </TableCell>
                  <TableCell>
                    <Select
                      size="small"
                      value={m.role}
                      onChange={(e) =>
                        onRoleChange(m.id, e.target.value as ProjectMember["role"])
                      }
                    >
                      <MenuItem value="owner">Owner</MenuItem>
                      <MenuItem value="editor">Can edit</MenuItem>
                      <MenuItem value="chatter">Can chat</MenuItem>
                    </Select>
                  </TableCell>
                  <TableCell align="right">
                    <IconButton size="small" aria-label="Remove member" onClick={() => onRemove(m.id)}>
                      <Icon icon="material-symbols:person-remove-rounded" width={18} />
                    </IconButton>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TableContainer>
      </Paper>

      <InviteMembersDialog
        open={open}
        onClose={() => setOpen(false)}
        candidates={candidates}
        onInvite={onInvite}
      />
    </Stack>
  );
};

export default ProjectMembers;
