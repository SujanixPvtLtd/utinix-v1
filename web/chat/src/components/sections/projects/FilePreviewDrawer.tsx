import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Divider from "@mui/material/Divider";
import Drawer from "@mui/material/Drawer";
import IconButton from "@mui/material/IconButton";
import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";
import { Icon } from "@iconify/react";

export interface PreviewFile {
  id: string;
  name: string;
  type: string;
  size: string;
  addedBy: string;
  addedAt: string;
  excerpt?: string;
}

export interface FilePreviewDrawerProps {
  file: PreviewFile | null;
  onClose: () => void;
  onDelete?: ((id: string) => void) | undefined;
}

const FilePreviewDrawer = ({ file, onClose, onDelete }: FilePreviewDrawerProps): JSX.Element => (
  <Drawer anchor="right" open={file !== null} onClose={onClose}>
    <Box sx={{ width: { xs: "100vw", sm: 480 }, display: "flex", flexDirection: "column", height: "100%" }}>
      <Stack
        direction="row"
        alignItems="center"
        spacing={1.5}
        sx={{ p: 2.5, borderBottom: "1px solid var(--color-line)" }}
      >
        <Typography variant="h6" sx={{ flex: 1, fontWeight: 700 }} noWrap>
          {file?.name ?? "File"}
        </Typography>
        <IconButton aria-label="Close preview" onClick={onClose}>
          <Icon icon="material-symbols:close-rounded" width={20} />
        </IconButton>
      </Stack>
      <Box sx={{ p: 2.5, flex: 1, overflow: "auto" }}>
        {file === null ? (
          <Typography color="text.secondary">Select a file to preview.</Typography>
        ) : (
          <Stack spacing={2}>
            <Stack direction="row" spacing={2}>
              <Info label="Type" value={file.type} />
              <Info label="Size" value={file.size} />
            </Stack>
            <Stack direction="row" spacing={2}>
              <Info label="Added by" value={file.addedBy} />
              <Info label="Added at" value={file.addedAt} />
            </Stack>
            {file.excerpt !== undefined && (
              <>
                <Divider />
                <Typography variant="body2" sx={{ whiteSpace: "pre-wrap", color: "text.secondary" }}>
                  {file.excerpt}
                </Typography>
              </>
            )}
          </Stack>
        )}
      </Box>
      <Stack
        direction="row"
        spacing={1}
        justifyContent="flex-end"
        sx={{ p: 2, borderTop: "1px solid var(--color-line)" }}
      >
        <Button onClick={onClose}>Close</Button>
        {file !== null && onDelete !== undefined && (
          <Button color="error" onClick={() => onDelete(file.id)}>
            Delete
          </Button>
        )}
      </Stack>
    </Box>
  </Drawer>
);

const Info = ({ label, value }: { label: string; value: string }): JSX.Element => (
  <Box sx={{ flex: 1 }}>
    <Typography variant="caption" sx={{ color: "text.secondary", textTransform: "uppercase", letterSpacing: 0.4 }}>
      {label}
    </Typography>
    <Typography variant="body2" sx={{ fontWeight: 500 }}>
      {value}
    </Typography>
  </Box>
);

export default FilePreviewDrawer;
