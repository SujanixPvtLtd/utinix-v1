import { useState } from "react";
import { Icon } from "@iconify/react";
import Button from "@mui/material/Button";
import IconButton from "@mui/material/IconButton";
import Paper from "@mui/material/Paper";
import Stack from "@mui/material/Stack";
import Table from "@mui/material/Table";
import TableBody from "@mui/material/TableBody";
import TableCell from "@mui/material/TableCell";
import TableHead from "@mui/material/TableHead";
import TableRow from "@mui/material/TableRow";
import Typography from "@mui/material/Typography";
import IngestionStageChip, {
  type IngestionStage,
} from "components/sections/assistants/IngestionStageChip";
import SuggestDocDialog from "components/sections/knowledge/SuggestDocDialog";

export interface KnowledgeDocument {
  id: string;
  name: string;
  by: string;
  effective: string;
  stage: IngestionStage;
  pages: number;
}

export interface KnowledgeDocumentsProps {
  docs: KnowledgeDocument[];
  canEdit: boolean;
  onUpload?: (file: File) => void;
  onSuggest?: (file: File | null, reason: string) => Promise<void> | void;
  onDelete?: (id: string) => void;
}

const KnowledgeDocuments = ({
  docs,
  canEdit,
  onUpload,
  onSuggest,
  onDelete,
}: KnowledgeDocumentsProps): JSX.Element => {
  const [suggestOpen, setSuggestOpen] = useState(false);
  const onPick = (e: React.ChangeEvent<HTMLInputElement>): void => {
    const f = e.target.files?.[0];
    if (f && onUpload) onUpload(f);
    e.target.value = "";
  };

  return (
    <Stack spacing={3}>
      {canEdit ? (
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
          <Typography variant="body2" sx={{ flex: 1 }}>Drop a document or click to upload.</Typography>
          <input type="file" hidden onChange={onPick} />
        </Paper>
      ) : (
        <Paper elevation={0} sx={{ p: 2.5, borderRadius: 3, bgcolor: "var(--color-bg2)" }}>
          <Stack direction="row" alignItems="center" spacing={2}>
            <Typography variant="body2" sx={{ flex: 1 }}>
              Not an editor on this collection — but you can suggest a document for the owner to review.
            </Typography>
            <Button variant="contained" onClick={() => setSuggestOpen(true)}>
              Suggest a document
            </Button>
          </Stack>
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
                <TableCell>{d.name}</TableCell>
                <TableCell>{d.pages}</TableCell>
                <TableCell>{d.by}</TableCell>
                <TableCell>{d.effective}</TableCell>
                <TableCell><IngestionStageChip stage={d.stage} /></TableCell>
                {canEdit && (
                  <TableCell align="right">
                    <IconButton size="small" aria-label="Remove" onClick={() => onDelete?.(d.id)}>
                      <Icon icon="material-symbols:delete-outline-rounded" width={18} />
                    </IconButton>
                  </TableCell>
                )}
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </Paper>

      {onSuggest !== undefined && (
        <SuggestDocDialog
          open={suggestOpen}
          onClose={() => setSuggestOpen(false)}
          onSuggest={onSuggest}
        />
      )}
    </Stack>
  );
};

export default KnowledgeDocuments;
