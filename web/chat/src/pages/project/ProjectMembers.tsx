import { useState } from "react";
import { Icon } from "@iconify/react";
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
import AvatarBubble from "components/common/AvatarBubble";
import ConfirmDialog from "components/sections/projects/ConfirmDialog";
import InviteMembersDialog, {
  type InviteUserRef,
} from "components/sections/projects/InviteMembersDialog";
import type { ProjectMember } from "services/api/types";

export type MemberRole = ProjectMember["role"];

export interface ProjectMembersProps {
  members: ProjectMember[];
  currentUserId: string;
  candidates: InviteUserRef[];
  inviteOpen: boolean;
  onInviteOpenChange: (open: boolean) => void;
  onRoleChange: (id: string, role: MemberRole) => Promise<void> | void;
  onRemove: (id: string) => Promise<void> | void;
  onInvite: (ids: string[], role: MemberRole) => Promise<void> | void;
}

const ProjectMembers = ({
  members,
  currentUserId,
  candidates,
  inviteOpen,
  onInviteOpenChange,
  onRoleChange,
  onRemove,
  onInvite,
}: ProjectMembersProps): JSX.Element => {
  const [toRemove, setToRemove] = useState<ProjectMember | null>(null);

  return (
    <Stack spacing={3}>
      <Stack direction="row" sx={{ justifyContent: "space-between", alignItems: "center" }}>
        <Typography variant="subtitle1" sx={{ fontWeight: 600 }}>
          {members.length} member{members.length === 1 ? "" : "s"}
        </Typography>
        <Button
          variant="contained"
          startIcon={<Icon icon="material-symbols:person-add-rounded" width={18} />}
          onClick={() => { onInviteOpenChange(true); }}
        >
          Invite people
        </Button>
      </Stack>

      <Paper elevation={0} sx={{ borderRadius: 3, border: "1px solid var(--color-line)", overflow: "hidden", bgcolor: "var(--color-surface)" }}>
        <TableContainer>
          <Table size="small">
            <TableHead>
              <TableRow>
                <TableCell sx={{ width: "40%" }}>Name</TableCell>
                <TableCell>Department</TableCell>
                <TableCell>Role</TableCell>
                <TableCell align="right"><span style={{ position: "absolute", left: -9999 }}>Remove</span></TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {members.map((m) => {
                const isOwner = m.role === "owner";
                return (
                  <TableRow key={m.user.id} hover>
                    <TableCell>
                      <Stack direction="row" spacing={1.5} sx={{ alignItems: "center" }}>
                        <AvatarBubble name={m.user.name} size={30} bg={m.user.colorBg ?? "var(--color-primary-l)"} fg={m.user.colorFg ?? "var(--color-primary-t)"} />
                        <Stack>
                          <Typography variant="body2" sx={{ fontWeight: 500 }}>
                            {m.user.name}
                            {m.user.id === currentUserId && (
                              <Typography component="span" variant="caption" sx={{ ml: 0.75, color: "text.secondary" }}>(you)</Typography>
                            )}
                          </Typography>
                          {m.user.email !== undefined && (
                            <Typography variant="caption" sx={{ color: "text.secondary" }}>{m.user.email}</Typography>
                          )}
                        </Stack>
                      </Stack>
                    </TableCell>
                    <TableCell>{m.user.dept ?? ""}</TableCell>
                    <TableCell>
                      <Select
                        size="small"
                        value={m.role}
                        disabled={isOwner}
                        inputProps={{ "aria-label": `Role for ${m.user.name}` }}
                        onChange={(e) => void onRoleChange(m.user.id, e.target.value)}
                      >
                        <MenuItem value="owner" disabled>Owner</MenuItem>
                        <MenuItem value="editor">Can edit</MenuItem>
                        <MenuItem value="chatter">Can chat</MenuItem>
                      </Select>
                    </TableCell>
                    <TableCell align="right">
                      {!isOwner && (
                        <IconButton size="small" aria-label={`Remove ${m.user.name}`} onClick={() => { setToRemove(m); }}>
                          <Icon icon="material-symbols:close-rounded" width={18} />
                        </IconButton>
                      )}
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </TableContainer>
      </Paper>

      <InviteMembersDialog
        open={inviteOpen}
        onClose={() => { onInviteOpenChange(false); }}
        candidates={candidates}
        onInvite={onInvite}
      />
      <ConfirmDialog
        open={toRemove !== null}
        title="Remove member?"
        body={toRemove === null ? "" : `${toRemove.user.name} will lose access to this project.`}
        confirmLabel="Remove"
        onClose={() => { setToRemove(null); }}
        onConfirm={() => (toRemove === null ? undefined : onRemove(toRemove.user.id))}
      />
    </Stack>
  );
};

export default ProjectMembers;
