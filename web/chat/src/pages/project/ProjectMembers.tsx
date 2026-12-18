import { useState } from "react";
import { Icon } from "@iconify/react";
import Button from "@mui/material/Button";
import IconButton from "@mui/material/IconButton";
import MenuItem from "@mui/material/MenuItem";
import Select from "@mui/material/Select";
import Stack from "@mui/material/Stack";
import Table from "@mui/material/Table";
import TableBody from "@mui/material/TableBody";
import TableCell from "@mui/material/TableCell";
import TableHead from "@mui/material/TableHead";
import TableRow from "@mui/material/TableRow";
import Box from "@mui/material/Box";
import AvatarBubble from "components/common/AvatarBubble";
import { tableWrapSx } from "components/sections/projects/refStyles";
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
      <Stack direction="row" sx={{ justifyContent: "flex-end", alignItems: "center" }}>
        <Button
          variant="contained"
          startIcon={<Icon icon="material-symbols:add-rounded" width={16} />}
          onClick={() => { onInviteOpenChange(true); }}
        >
          Invite people
        </Button>
      </Stack>

      <Box sx={tableWrapSx}>
        <Table>
          <TableHead>
            <TableRow>
              <TableCell scope="col" sx={{ width: "40%" }}>Name</TableCell>
              <TableCell scope="col" sx={{ width: "30%" }}>Department</TableCell>
              <TableCell scope="col" sx={{ width: "22%" }}>Role</TableCell>
              <TableCell scope="col" sx={{ width: "8%" }}><span style={{ position: "absolute", left: -9999 }}>Remove</span></TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {members.map((m) => {
              const isOwner = m.role === "owner";
              return (
                <TableRow key={m.user.id}>
                  <TableCell component="th" scope="row">
                    <Stack direction="row" sx={{ alignItems: "center", gap: 1.25 }}>
                      <AvatarBubble name={m.user.name} size={32} bg={m.user.colorBg ?? "var(--color-primary-l)"} fg={m.user.colorFg ?? "var(--color-primary-t)"} />
                      <Box component="span">
                        <Box component="span" sx={{ display: "block" }}>
                          {m.user.name}
                          {m.user.id === currentUserId && (
                            <Box component="span" sx={{ ml: 0.5, fontSize: 12, color: "var(--color-text2)" }}>(you)</Box>
                          )}
                        </Box>
                        {m.user.email !== undefined && (
                          <Box component="span" sx={{ fontSize: 12, color: "var(--color-text2)" }}>{m.user.email}</Box>
                        )}
                      </Box>
                    </Stack>
                  </TableCell>
                  <TableCell>{m.user.dept ?? ""}</TableCell>
                  <TableCell>
                    <Select
                      size="small"
                      fullWidth
                      value={m.role}
                      disabled={isOwner}
                      inputProps={{ "aria-label": `Role for ${m.user.name}` }}
                      onChange={(e) => void onRoleChange(m.user.id, e.target.value)}
                      sx={{ height: 32, fontSize: 13, borderRadius: "8px", bgcolor: "var(--color-surface)", "& fieldset": { borderColor: "var(--color-line2)" } }}
                    >
                      <MenuItem value="owner" disabled>Owner</MenuItem>
                      <MenuItem value="editor">Can edit</MenuItem>
                      <MenuItem value="chatter">Can chat</MenuItem>
                    </Select>
                  </TableCell>
                  <TableCell align="right">
                    {!isOwner && (
                      <IconButton aria-label={`Remove ${m.user.name}`} onClick={() => { setToRemove(m); }} sx={{ width: 34, height: 34, borderRadius: "8px", color: "var(--color-text2)" }}>
                        <Icon icon="material-symbols:close-rounded" width={16} />
                      </IconButton>
                    )}
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      </Box>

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
