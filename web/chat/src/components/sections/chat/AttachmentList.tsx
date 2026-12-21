// Chat attachment list (ADR 0023). Shows the attachments the current chat owns, with a
// status badge; a failed or quarantined row explains why in plain words through
// `attachmentCopy`. Rendering only — the hook does the fetching and polling.

import { Icon } from "@iconify/react";
import {
  Box,
  Chip,
  CircularProgress,
  LinearProgress,
  Stack,
  Tooltip,
  Typography,
} from "@mui/material";
import type { ReactNode } from "react";
import { attachmentErrorText } from "lib/attachmentCopy";
import type { Attachment, AttachmentStatus } from "services/api/attachments";

const KIND_ICONS: Record<Attachment["kind"], string> = {
  pdf: "material-symbols:picture-as-pdf-outline",
  docx: "material-symbols:description-outline",
  txt: "material-symbols:article-outline",
  json: "material-symbols:code-off-outline",
};

const STATUS_LABEL: Record<AttachmentStatus, string> = {
  pending: "Waiting",
  ingesting: "Reading",
  ready: "Ready",
  failed: "Failed",
  quarantined: "Refused",
};

const STATUS_COLOR: Record<
  AttachmentStatus,
  "default" | "info" | "success" | "error" | "warning"
> = {
  pending: "default",
  ingesting: "info",
  ready: "success",
  failed: "error",
  quarantined: "warning",
};

const prettyBytes = (bytes: number): string => {
  if (bytes < 1024) return `${String(bytes)} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
};

interface Props {
  attachments: Attachment[];
  uploading: boolean;
  compact?: boolean;
}

export const AttachmentList = ({
  attachments,
  uploading,
  compact,
}: Props): ReactNode => {
  if (attachments.length === 0 && !uploading) return null;
  return (
    <Stack spacing={0.75} sx={{ width: "100%" }}>
      {uploading ? (
        <Stack direction="row" spacing={1} alignItems="center">
          <CircularProgress size={14} />
          <Typography variant="caption" color="text.secondary">
            Uploading…
          </Typography>
        </Stack>
      ) : null}
      {attachments.map((row) => (
        <Row key={row.id} row={row} compact={compact ?? false} />
      ))}
    </Stack>
  );
};

interface RowProps {
  row: Attachment;
  compact: boolean;
}

const Row = ({ row, compact }: RowProps): ReactNode => {
  const busy = row.status === "pending" || row.status === "ingesting";
  const refused = row.status === "failed" || row.status === "quarantined";
  const tooltip = refused ? attachmentErrorText(row.errorCode) : row.filename;
  return (
    <Tooltip title={tooltip} placement="top">
      <Box
        sx={{
          display: "flex",
          alignItems: "center",
          gap: 1,
          px: 1,
          py: compact ? 0.25 : 0.5,
          borderRadius: 1,
          border: (t) => `1px solid ${t.palette.divider}`,
        }}
      >
        <Icon icon={KIND_ICONS[row.kind]} width={18} />
        <Stack sx={{ flexGrow: 1, minWidth: 0 }}>
          <Typography variant="body2" noWrap sx={{ fontWeight: 500 }}>
            {row.filename}
          </Typography>
          <Typography variant="caption" color="text.secondary">
            {prettyBytes(row.sizeBytes)}
            {row.status === "ready" && row.chunkCount !== undefined
              ? ` · ${String(row.chunkCount)} chunks`
              : null}
            {refused ? ` · ${attachmentErrorText(row.errorCode)}` : null}
          </Typography>
          {busy ? (
            <LinearProgress
              variant="indeterminate"
              sx={{ mt: 0.25, height: 2, borderRadius: 1 }}
            />
          ) : null}
        </Stack>
        <Chip
          size="small"
          label={STATUS_LABEL[row.status]}
          color={STATUS_COLOR[row.status]}
          variant={row.status === "ready" ? "filled" : "outlined"}
        />
      </Box>
    </Tooltip>
  );
};

export default AttachmentList;
