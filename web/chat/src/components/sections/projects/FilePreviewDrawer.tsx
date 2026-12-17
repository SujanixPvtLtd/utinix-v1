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
  onAsk?: ((file: PreviewFile) => void) | undefined;
}

const LINE_WIDTHS = [92, 86, 95, 70, 88, 60];

const FilePreviewDrawer = ({ file, onClose, onDelete, onAsk }: FilePreviewDrawerProps): JSX.Element => (
  <Drawer anchor="right" open={file !== null} onClose={onClose}>
    <Box sx={{ width: { xs: "100vw", sm: 480 }, display: "flex", flexDirection: "column", height: "100%" }}>
      <Stack
        direction="row"
        spacing={1.5}
        sx={{ alignItems: "center", p: 2.5, borderBottom: "1px solid var(--color-line)" }}
      >
        <Box sx={{ flex: 1, minWidth: 0 }}>
          <Typography variant="h6" sx={{ fontWeight: 700 }} noWrap>
            {file?.name ?? "File"}
          </Typography>
          <Typography variant="caption" sx={{ color: "text.secondary" }}>Project knowledge</Typography>
        </Box>
        <IconButton aria-label="Close preview" onClick={onClose}>
          <Icon icon="material-symbols:close-rounded" width={20} />
        </IconButton>
      </Stack>
      <Box sx={{ p: 2.5, flex: 1, overflow: "auto" }}>
        {file === null ? (
          <Typography color="text.secondary">Select a file to preview.</Typography>
        ) : (
          <Stack spacing={2.5}>
            <Box sx={{ p: 3, border: "1px solid var(--color-line)", borderRadius: 2, bgcolor: "var(--color-surface)" }}>
              <Typography variant="overline" sx={{ color: "text.secondary" }}>Preview</Typography>
              <Typography variant="h6" sx={{ fontSize: 18, fontWeight: 700 }}>{file.name.replace(/\.\w+$/, "")}</Typography>
              <Stack spacing={0.75} sx={{ mt: 1.5 }}>
                {LINE_WIDTHS.map((w) => (
                  <Box key={w} sx={{ height: 7, width: `${String(w)}%`, bgcolor: "var(--color-line2)", borderRadius: 0.5 }} />
                ))}
              </Stack>
            </Box>
            <Stack direction="row" spacing={2}>
              <Info label="Type" value={file.type} />
              <Info label="Size" value={file.size} />
            </Stack>
            <Stack direction="row" spacing={2}>
              <Info label="Added by" value={file.addedBy} />
              <Info label="Added" value={file.addedAt} />
            </Stack>
            <Info label="Indexed" value="Yes - searchable in every project chat" />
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
        sx={{ justifyContent: "flex-end", p: 2, borderTop: "1px solid var(--color-line)" }}
      >
        <Button onClick={onClose}>Close</Button>
        {file !== null && onDelete !== undefined && (
          <Button color="error" onClick={() => { onDelete(file.id); }}>
            Remove
          </Button>
        )}
        {file !== null && onAsk !== undefined && (
          <Button variant="contained" onClick={() => { onAsk(file); }} startIcon={<Icon icon="material-symbols:chat-bubble-outline-rounded" width={18} />}>
            Ask about this file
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
