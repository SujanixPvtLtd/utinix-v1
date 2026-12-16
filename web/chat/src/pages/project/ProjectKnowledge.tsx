import { useState } from "react";
import { Icon } from "@iconify/react";
import Button from "@mui/material/Button";
import IconButton from "@mui/material/IconButton";
import Menu from "@mui/material/Menu";
import MenuItem from "@mui/material/MenuItem";
import Paper from "@mui/material/Paper";
import Stack from "@mui/material/Stack";
import Table from "@mui/material/Table";
import TableBody from "@mui/material/TableBody";
import TableCell from "@mui/material/TableCell";
import TableContainer from "@mui/material/TableContainer";
import TableHead from "@mui/material/TableHead";
import TableRow from "@mui/material/TableRow";
import CapacityBar from "components/common/CapacityBar";
import FilePreviewDrawer, { type PreviewFile } from "components/sections/projects/FilePreviewDrawer";

export interface ProjectKnowledgeFile {
  id: string;
  name: string;
  size: string;
  addedBy: string;
  addedAt: string;
  type: string;
}

export interface ProjectKnowledgeProps {
  files: ProjectKnowledgeFile[];
  capacityPct: number;
  onUpload?: (file: File) => void;
  onSync?: () => void;
  onDelete?: (id: string) => void;
}

const ProjectKnowledge = ({ files, capacityPct, onUpload, onSync, onDelete }: ProjectKnowledgeProps): JSX.Element => {
  const [menuEl, setMenuEl] = useState<HTMLElement | null>(null);
  const [preview, setPreview] = useState<PreviewFile | null>(null);

  const onPickFile = (e: React.ChangeEvent<HTMLInputElement>): void => {
    const f = e.target.files?.[0];
    if (f && onUpload) onUpload(f);
    e.target.value = "";
  };

  return (
    <Stack spacing={3}>
      <Stack direction="row" alignItems="center" spacing={2}>
        <CapacityBar label="Project knowledge storage" usedPct={capacityPct} />
        <Button
          variant="contained"
          onClick={(e) => setMenuEl(e.currentTarget)}
          startIcon={<Icon icon="material-symbols:add-rounded" width={18} />}
        >
          Add content
        </Button>
        <Button startIcon={<Icon icon="material-symbols:sync-rounded" width={18} />} onClick={onSync}>
          Sync SharePoint
        </Button>
      </Stack>
      <Menu anchorEl={menuEl} open={menuEl !== null} onClose={() => setMenuEl(null)}>
        <MenuItem component="label">
          Upload from computer
          <input type="file" hidden onChange={onPickFile} />
        </MenuItem>
        <MenuItem onClick={() => setMenuEl(null)}>Add SharePoint folder</MenuItem>
        <MenuItem onClick={() => setMenuEl(null)}>Add text content</MenuItem>
      </Menu>

      <Paper elevation={0} sx={{ borderRadius: 3, border: "1px solid var(--color-line)", overflow: "hidden" }}>
        <TableContainer>
          <Table size="small">
            <TableHead>
              <TableRow>
                <TableCell>Name</TableCell>
                <TableCell>Size</TableCell>
                <TableCell>Added by</TableCell>
                <TableCell>Date</TableCell>
                <TableCell align="right">Actions</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {files.map((f) => (
                <TableRow
                  key={f.id}
                  hover
                  onClick={() => setPreview({ id: f.id, name: f.name, size: f.size, type: f.type, addedBy: f.addedBy, addedAt: f.addedAt })}
                  sx={{ cursor: "pointer" }}
                >
                  <TableCell>
                    <Stack direction="row" spacing={1.5} alignItems="center">
                      <Icon icon="material-symbols:description-outline-rounded" width={18} />
                      <span>{f.name}</span>
                    </Stack>
                  </TableCell>
                  <TableCell>{f.size}</TableCell>
                  <TableCell>{f.addedBy}</TableCell>
                  <TableCell>{f.addedAt}</TableCell>
                  <TableCell align="right" onClick={(e) => e.stopPropagation()}>
                    <IconButton
                      size="small"
                      aria-label="Delete file"
                      onClick={() => onDelete?.(f.id)}
                    >
                      <Icon icon="material-symbols:delete-outline-rounded" width={18} />
                    </IconButton>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TableContainer>
      </Paper>

      <FilePreviewDrawer file={preview} onClose={() => setPreview(null)} onDelete={onDelete} />
    </Stack>
  );
};

export default ProjectKnowledge;
