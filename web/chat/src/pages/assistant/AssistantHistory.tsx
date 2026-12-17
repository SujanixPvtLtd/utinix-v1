import { useState } from "react";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Paper from "@mui/material/Paper";
import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";
import StatusChip, { type StatusTone } from "components/common/StatusChip";
import PublishAssistantDialog, {
  type ReleaseGate,
} from "components/sections/assistants/PublishAssistantDialog";

export interface AssistantVersion {
  ver: number;
  at: string;
  by: string;
  summary: string;
  status: "draft" | "live" | "superseded" | "pendingApproval";
}

export interface AssistantHistoryProps {
  versions: AssistantVersion[];
  hasDraft: boolean;
  onCheck: () => Promise<ReleaseGate>;
  onPublish: (comment: string) => Promise<void>;
  onRestore: (ver: number) => void;
}

const toneFor: Record<AssistantVersion["status"], StatusTone> = {
  draft: "draft",
  live: "live",
  superseded: "superseded",
  pendingApproval: "pendingApproval",
};

const AssistantHistory = ({ versions, hasDraft, onCheck, onPublish, onRestore }: AssistantHistoryProps): JSX.Element => {
  const [open, setOpen] = useState(false);
  return (
    <Stack spacing={2}>
      <Paper
        elevation={0}
        sx={{
          p: 2.5,
          borderRadius: 3,
          border: "1px solid var(--color-primary)",
          bgcolor: "var(--color-primary-l)",
        }}
      >
        <Stack direction="row" spacing={2} sx={{ alignItems: "center", justifyContent: "space-between" }}>
          <Stack>
            <Typography variant="subtitle2" sx={{ fontWeight: 700 }}>
              {hasDraft ? "Draft changes ready to publish" : "No unpublished changes"}
            </Typography>
            <Typography variant="caption" sx={{ color: "text.secondary" }}>
              Runs tests + 118 safety checks + permission checks. Needs ≥ 90% pass and no permission leaks.
            </Typography>
          </Stack>
          <Button variant="contained" disabled={!hasDraft} onClick={() => { setOpen(true); }}>
            Publish
          </Button>
        </Stack>
      </Paper>

      <Paper elevation={0} sx={{ p: 2.5, borderRadius: 3, bgcolor: "var(--color-bg2)" }}>
        <Typography variant="subtitle2" sx={{ fontWeight: 700, mb: 2 }}>
          Version history
        </Typography>
        <Stack divider={<Box sx={{ height: 1, bgcolor: "var(--color-line)" }} />}>
          {versions.map((v) => (
            <Stack key={v.ver} direction="row" sx={{ alignItems: "center", py: 1.5 }} spacing={2}>
              <Box sx={{ width: 48, fontWeight: 700 }}>v{v.ver}</Box>
              <Stack sx={{ flex: 1 }}>
                <Typography variant="body2" sx={{ fontWeight: 500 }}>{v.summary}</Typography>
                <Typography variant="caption" sx={{ color: "text.secondary" }}>
                  {v.by} · {v.at}
                </Typography>
              </Stack>
              <StatusChip tone={toneFor[v.status]} label={v.status === "pendingApproval" ? "Pending approval" : v.status} />
              {v.status !== "live" && v.status !== "draft" && (
                <Button size="small" onClick={() => { onRestore(v.ver); }}>Restore</Button>
              )}
            </Stack>
          ))}
        </Stack>
      </Paper>

      <PublishAssistantDialog open={open} onClose={() => { setOpen(false); }} onCheck={onCheck} onPublish={onPublish} />
    </Stack>
  );
};

export default AssistantHistory;
