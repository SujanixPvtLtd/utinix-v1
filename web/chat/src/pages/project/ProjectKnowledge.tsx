import { useRef, useState } from "react";
import { Icon } from "@iconify/react";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import IconButton from "@mui/material/IconButton";
import Menu from "@mui/material/Menu";
import MenuItem from "@mui/material/MenuItem";
import MenuList from "@mui/material/MenuList";
import ListItemIcon from "@mui/material/ListItemIcon";
import MenuItemText from "@mui/material/ListItemText";
import Stack from "@mui/material/Stack";
import Table from "@mui/material/Table";
import TableBody from "@mui/material/TableBody";
import TableCell from "@mui/material/TableCell";
import TableHead from "@mui/material/TableHead";
import TableRow from "@mui/material/TableRow";
import TextField from "@mui/material/TextField";
import Typography from "@mui/material/Typography";
import Dialog from "components/common/Dialog";
import AvatarBubble from "components/common/AvatarBubble";
import { btnNeutralSx, FileBox, tableWrapSx, UsageBar } from "components/sections/projects/refStyles";
import ConfirmDialog from "components/sections/projects/ConfirmDialog";
import type { ProjectFile, UserRef } from "services/api/types";

export interface ProjectKnowledgeProps {
  files: ProjectFile[];
  /** Project members, used to show the adder's avatar. */
  people?: UserRef[];
  capacityPct: number;
  onUploadFiles: (files: File[]) => Promise<void> | void;
  onAddText: (title: string, content: string) => Promise<void> | void;
  onLinkSharePoint: (folder: string) => Promise<void> | void;
  onSync: () => void;
  onDelete: (file: ProjectFile) => Promise<void> | void;
  onOpenFile: (file: ProjectFile) => void;
}

const SP_FOLDERS = [
  "Billing Operations / Monthly MIS",
  "Commercial / Circulars",
  "Smart Meter PMO / Weekly reports",
];

type Modal = "text" | "sharepoint" | null;

const ProjectKnowledge = ({
  files,
  people = [],
  capacityPct,
  onUploadFiles,
  onAddText,
  onLinkSharePoint,
  onSync,
  onDelete,
  onOpenFile,
}: ProjectKnowledgeProps): JSX.Element => {
  const [menuEl, setMenuEl] = useState<HTMLElement | null>(null);
  const [modal, setModal] = useState<Modal>(null);
  const [toDelete, setToDelete] = useState<ProjectFile | null>(null);
  const [textTitle, setTextTitle] = useState("");
  const [textBody, setTextBody] = useState("");
  const [folder, setFolder] = useState(SP_FOLDERS[0] ?? "");
  const fileInput = useRef<HTMLInputElement | null>(null);

  const onPickFiles = (e: React.ChangeEvent<HTMLInputElement>): void => {
    const picked = Array.from(e.target.files ?? []);
    if (picked.length > 0) void onUploadFiles(picked);
    e.target.value = "";
  };

  const closeModal = (): void => { setModal(null); };

  return (
    <Stack spacing={3}>
      <Stack direction="row" sx={{ alignItems: "center", flexWrap: "wrap", gap: 1.25 }}>
        <Box sx={{ flex: "1 1 300px" }}>
          <UsageBar pct={capacityPct} maxWidth={420}>
            {String(capacityPct)}% of project capacity used {"·"} files are searched automatically in every chat in this project
          </UsageBar>
        </Box>
        <Button variant="outlined" sx={btnNeutralSx} startIcon={<Icon icon="material-symbols:sync-rounded" width={16} />} onClick={onSync}>
          Sync SharePoint
        </Button>
        <Button
          variant="contained"
          aria-haspopup="menu"
          onClick={(e) => { setMenuEl(e.currentTarget); }}
          startIcon={<Icon icon="material-symbols:add-rounded" width={16} />}
        >
          Add content
        </Button>
        <input ref={fileInput} type="file" multiple hidden onChange={onPickFiles} aria-label="Upload files" />
      </Stack>
      <Menu anchorEl={menuEl} open={menuEl !== null} onClose={() => { setMenuEl(null); }}>
        <MenuList sx={{ minWidth: 230 }}>
          <MenuItem onClick={() => { setMenuEl(null); fileInput.current?.click(); }}>
            <ListItemIcon><Icon icon="material-symbols:upload-rounded" width={18} /></ListItemIcon>
            <MenuItemText>Upload files</MenuItemText>
          </MenuItem>
          <MenuItem onClick={() => { setMenuEl(null); setModal("sharepoint"); }}>
            <ListItemIcon><Icon icon="material-symbols:folder-open-outline-rounded" width={18} /></ListItemIcon>
            <MenuItemText>Link a SharePoint folder</MenuItemText>
          </MenuItem>
          <MenuItem onClick={() => { setMenuEl(null); setModal("text"); }}>
            <ListItemIcon><Icon icon="material-symbols:text-fields-rounded" width={18} /></ListItemIcon>
            <MenuItemText>Add text content</MenuItemText>
          </MenuItem>
        </MenuList>
      </Menu>

      <Box sx={tableWrapSx}>
        <Table>
          <TableHead>
            <TableRow>
              <TableCell scope="col" sx={{ width: "46%" }}>Name</TableCell>
              <TableCell scope="col" sx={{ width: "14%" }}>Size</TableCell>
              <TableCell scope="col" sx={{ width: "18%" }}>Added by</TableCell>
              <TableCell scope="col" sx={{ width: "14%" }}>Date</TableCell>
              <TableCell scope="col" sx={{ width: "8%" }}><span style={{ position: "absolute", left: -9999 }}>Actions</span></TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {files.map((f) => {
              // ProjectFile.addedBy is a display name only (no user id yet, #240): use a
              // member's colours only when the name is unambiguous, else the neutral avatar.
              const named = people.filter((p) => p.name === f.addedBy);
              const adder = named.length === 1 ? named[0] : undefined;
              return (
                <TableRow key={f.id} className="click" onClick={() => { onOpenFile(f); }} tabIndex={0} role="link" onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); onOpenFile(f); } }}>
                  <TableCell component="th" scope="row">
                    <Stack direction="row" sx={{ alignItems: "center", gap: 1.25 }}>
                      <FileBox type={f.type} />
                      <span>{f.name}</span>
                    </Stack>
                  </TableCell>
                  <TableCell>{f.size}</TableCell>
                  <TableCell>
                    <Stack direction="row" sx={{ alignItems: "center", gap: 1.25, fontSize: 13 }}>
                      <AvatarBubble name={f.addedBy} size={24} bg={adder?.colorBg ?? "var(--color-bg3)"} fg={adder?.colorFg ?? "var(--color-text2)"} />
                      {f.addedBy}
                    </Stack>
                  </TableCell>
                  <TableCell sx={{ color: "var(--color-text2)" }}>{f.addedAt}</TableCell>
                  <TableCell align="right" onClick={(e) => { e.stopPropagation(); }}>
                    <IconButton size="small" aria-label={`Remove ${f.name}`} onClick={() => { setToDelete(f); }} sx={{ width: 34, height: 34, borderRadius: "8px", color: "var(--color-text2)" }}>
                      <Icon icon="material-symbols:delete-outline-rounded" width={16} />
                    </IconButton>
                  </TableCell>
                </TableRow>
              );
            })}
            {files.length === 0 && (
              <TableRow>
                <TableCell colSpan={5} sx={{ color: "var(--color-text2)" }}>No files yet.</TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </Box>

      <Dialog
        open={modal === "text"}
        onClose={closeModal}
        title="Add text content"
        actions={
          <>
            <Button onClick={closeModal}>Cancel</Button>
            <Button
              variant="contained"
              onClick={() => {
                void Promise.resolve(onAddText(textTitle, textBody)).then(() => {
                  setTextTitle("");
                  setTextBody("");
                  closeModal();
                });
              }}
            >
              Add
            </Button>
          </>
        }
      >
        <Stack spacing={2} sx={{ pt: 1 }}>
          <TextField label="Title" placeholder="e.g. Glossary of billing terms" value={textTitle} onChange={(e) => { setTextTitle(e.target.value); }} />
          <TextField label="Content" multiline minRows={6} value={textBody} onChange={(e) => { setTextBody(e.target.value); }} />
        </Stack>
      </Dialog>

      <Dialog
        open={modal === "sharepoint"}
        onClose={closeModal}
        title="Link a SharePoint folder"
        actions={
          <>
            <Button onClick={closeModal}>Cancel</Button>
            <Button
              variant="contained"
              onClick={() => {
                void Promise.resolve(onLinkSharePoint(folder)).then(closeModal);
              }}
            >
              Link folder
            </Button>
          </>
        }
      >
        <TextField select fullWidth label="Folder" value={folder} onChange={(e) => { setFolder(e.target.value); }} sx={{ mt: 1 }}>
          {SP_FOLDERS.map((f) => (
            <MenuItem key={f} value={f}>{f}</MenuItem>
          ))}
        </TextField>
        <Typography variant="caption" sx={{ display: "block", mt: 1.5, color: "text.secondary" }}>
          Kept in sync - checks every hour.
        </Typography>
      </Dialog>

      <ConfirmDialog
        open={toDelete !== null}
        title="Remove file?"
        body={toDelete === null ? "" : `"${toDelete.name}" will no longer be used in this project's chats.`}
        confirmLabel="Remove"
        onClose={() => { setToDelete(null); }}
        onConfirm={() => (toDelete === null ? undefined : onDelete(toDelete))}
      />
    </Stack>
  );
};

export default ProjectKnowledge;
