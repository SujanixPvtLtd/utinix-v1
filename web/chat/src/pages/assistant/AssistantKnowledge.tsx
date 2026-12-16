import { useState } from "react";
import { Icon } from "@iconify/react";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import IconButton from "@mui/material/IconButton";
import InputAdornment from "@mui/material/InputAdornment";
import Paper from "@mui/material/Paper";
import Stack from "@mui/material/Stack";
import Table from "@mui/material/Table";
import TableBody from "@mui/material/TableBody";
import TableCell from "@mui/material/TableCell";
import TableHead from "@mui/material/TableHead";
import TableRow from "@mui/material/TableRow";
import TextField from "@mui/material/TextField";
import Typography from "@mui/material/Typography";
import IngestionStageChip, {
  type IngestionStage,
} from "components/sections/assistants/IngestionStageChip";

export interface AsstDoc {
  id: string;
  name: string;
  size: string;
  pages: number;
  by: string;
  effective: string;
  stage: IngestionStage;
  note?: string;
}

export interface AsstQa {
  id: string;
  q: string;
  a: string;
}

export interface AsstCollection {
  id: string;
  name: string;
  on: boolean;
}

export interface AssistantKnowledgeProps {
  docs: AsstDoc[];
  qa: AsstQa[];
  collections: AsstCollection[];
  canEdit: boolean;
  onUpload?: (f: File) => void;
  onDeleteDoc?: (id: string) => void;
  onToggleCollection?: (id: string, on: boolean) => void;
}

const AssistantKnowledge = ({
  docs,
  qa,
  collections,
  canEdit,
  onUpload,
  onDeleteDoc,
  onToggleCollection,
}: AssistantKnowledgeProps): JSX.Element => {
  const [preview, setPreview] = useState("");

  const onPick = (e: React.ChangeEvent<HTMLInputElement>): void => {
    const f = e.target.files?.[0];
    if (f && onUpload) onUpload(f);
    e.target.value = "";
  };

  return (
    <Stack spacing={3}>
      {canEdit && (
        <Paper
          component="label"
          elevation={0}
          sx={{
            display: "flex",
            alignItems: "center",
            gap: 2,
            p: 2.25,
            borderRadius: 3,
            border: "1.5px dashed var(--color-line2)",
            bgcolor: "var(--color-surface)",
            cursor: "pointer",
            "&:hover": { borderColor: "var(--color-primary)", bgcolor: "var(--color-primary-l)" },
          }}
        >
          <Icon icon="material-symbols:upload-file-outline-rounded" width={24} />
          <Typography variant="body2" sx={{ flex: 1 }}>
            Drop a document or click to upload. PDF, DOCX, XLSX, TXT.
          </Typography>
          <input type="file" hidden onChange={onPick} />
        </Paper>
      )}

      <Paper elevation={0} sx={{ borderRadius: 3, border: "1px solid var(--color-line)", overflow: "hidden" }}>
        <Table size="small">
          <TableHead>
            <TableRow>
              <TableCell>Document</TableCell>
              <TableCell>Pages</TableCell>
              <TableCell>Added by</TableCell>
              <TableCell>Effective</TableCell>
              <TableCell>Status</TableCell>
              {canEdit && <TableCell align="right">Actions</TableCell>}
            </TableRow>
          </TableHead>
          <TableBody>
            {docs.map((d) => (
              <TableRow key={d.id} hover>
                <TableCell>
                  <Typography variant="body2" sx={{ fontWeight: 500 }}>{d.name}</Typography>
                  {d.note !== undefined && (
                    <Typography variant="caption" sx={{ color: "text.secondary" }}>{d.note}</Typography>
                  )}
                </TableCell>
                <TableCell>{d.pages}</TableCell>
                <TableCell>{d.by}</TableCell>
                <TableCell>{d.effective}</TableCell>
                <TableCell><IngestionStageChip stage={d.stage} /></TableCell>
                {canEdit && (
                  <TableCell align="right">
                    <IconButton size="small" aria-label="Remove" onClick={() => onDeleteDoc?.(d.id)}>
                      <Icon icon="material-symbols:delete-outline-rounded" width={18} />
                    </IconButton>
                  </TableCell>
                )}
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </Paper>

      <Box sx={{ display: "grid", gap: 3, gridTemplateColumns: { xs: "1fr", md: "1fr 1fr" } }}>
        <Paper elevation={0} sx={{ p: 2.5, borderRadius: 3, bgcolor: "var(--color-bg2)" }}>
          <Typography variant="subtitle2" sx={{ fontWeight: 700, mb: 1 }}>Curated Q&amp;A</Typography>
          <Stack spacing={1}>
            {qa.map((p) => (
              <Stack key={p.id} spacing={0.5}>
                <Typography variant="body2" sx={{ fontWeight: 500 }}>{p.q}</Typography>
                <Typography variant="caption" sx={{ color: "text.secondary" }}>{p.a}</Typography>
              </Stack>
            ))}
          </Stack>
        </Paper>
        <Paper elevation={0} sx={{ p: 2.5, borderRadius: 3, bgcolor: "var(--color-bg2)" }}>
          <Typography variant="subtitle2" sx={{ fontWeight: 700, mb: 1 }}>Linked collections</Typography>
          <Stack spacing={1}>
            {collections.map((c) => (
              <Stack key={c.id} direction="row" alignItems="center" justifyContent="space-between">
                <Typography variant="body2">{c.name}</Typography>
                <Button
                  size="small"
                  onClick={() => onToggleCollection?.(c.id, !c.on)}
                >
                  {c.on ? "On" : "Off"}
                </Button>
              </Stack>
            ))}
          </Stack>
        </Paper>
      </Box>

      <TextField
        variant="outlined"
        label="Check what it finds"
        placeholder="Type a question to preview retrieval"
        value={preview}
        onChange={(e) => setPreview(e.target.value)}
        slotProps={{
          input: {
            startAdornment: (
              <InputAdornment position="start">
                <Icon icon="material-symbols:search-rounded" width={18} />
              </InputAdornment>
            ),
          },
        }}
      />
    </Stack>
  );
};

export default AssistantKnowledge;
