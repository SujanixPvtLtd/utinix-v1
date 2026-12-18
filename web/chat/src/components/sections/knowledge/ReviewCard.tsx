import { useState } from "react";
import { Icon } from "@iconify/react";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Paper from "@mui/material/Paper";
import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";
import FilePreviewDrawer from "components/sections/projects/FilePreviewDrawer";
import type { KnowledgeDocItem } from "services/api/knowledge";

export interface ReviewCardProps {
  doc: KnowledgeDocItem;
  collectionName?: string;
  onDecide: (decision: "approve" | "reject") => Promise<void> | void;
}

const Fact = ({ icon, text }: { icon: string; text: string }): JSX.Element => (
  <Stack direction="row" spacing={0.5} sx={{ alignItems: "center", color: "text.secondary" }}>
    <Icon icon={icon} width={14} />
    <Typography variant="caption">{text}</Typography>
  </Stack>
);

const btn = { height: 32, fontSize: 13, fontWeight: 500, borderColor: "var(--color-line)" } as const;

const ReviewCard = ({ doc, collectionName, onDecide }: ReviewCardProps): JSX.Element => {
  const [busy, setBusy] = useState(false);
  const [previewing, setPreviewing] = useState(false);
  const decide = async (d: "approve" | "reject"): Promise<void> => {
    setBusy(true);
    try {
      await onDecide(d);
    } finally {
      setBusy(false);
    }
  };
  return (
    <Paper elevation={0} sx={{ p: "18px", borderRadius: "14px", border: "1px solid var(--color-line)", bgcolor: "var(--color-surface)" }}>
      <Stack direction="row" spacing={2} useFlexGap sx={{ alignItems: "flex-start", flexWrap: "wrap" }}>
        <Box sx={{ width: 40, height: 40, borderRadius: "10px", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 11, fontWeight: 700, bgcolor: "var(--color-primary-l)", color: "var(--color-primary-t)" }}>
          {doc.type ?? "DOC"}
        </Box>
        <Box sx={{ flex: 1, minWidth: 240 }}>
          <Typography sx={{ fontWeight: 600 }}>{doc.name}</Typography>
          <Typography variant="caption" sx={{ color: "text.secondary" }}>
            {doc.note ?? `Added by ${doc.by?.name ?? "someone"}`}
            {collectionName !== undefined ? ` · for ${collectionName}` : ""}
          </Typography>
          <Stack direction="row" spacing={2} useFlexGap sx={{ mt: 0.75, flexWrap: "wrap" }}>
            <Fact icon="material-symbols:description-outline-rounded" text={`${String(doc.pages ?? 0)} pages`} />
            <Fact icon="material-symbols:check-rounded" text={`read cleanly ${String(doc.quality ?? 0)}%`} />
            <Fact icon="material-symbols:shield-outline-rounded" text="no personal data" />
            <Fact icon="material-symbols:schedule-outline-rounded" text={`effective ${doc.effectiveAt ?? "today"}`} />
          </Stack>
        </Box>
        <Stack direction="row" spacing={1}>
          <Button size="small" variant="outlined" color="inherit" startIcon={<Icon icon="material-symbols:visibility-outline-rounded" width={16} />} onClick={() => { setPreviewing(true); }} sx={btn}>Preview</Button>
          <Button size="small" variant="outlined" color="inherit" disabled={busy} onClick={() => void decide("reject")} sx={btn}>Don&apos;t add</Button>
          <Button size="small" variant="contained" disabled={busy} onClick={() => void decide("approve")}>Add to collection</Button>
        </Stack>
      </Stack>
      <FilePreviewDrawer
        file={previewing ? { id: doc.id, name: doc.name, type: doc.type ?? "PDF", size: `${String(doc.pages ?? 0)} pages`, addedBy: doc.by?.name ?? "", addedAt: doc.effectiveAt ?? "" } : null}
        onClose={() => { setPreviewing(false); }}
      />
    </Paper>
  );
};

export default ReviewCard;
