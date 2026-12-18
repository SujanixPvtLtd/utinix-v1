import { useState } from "react";
import { Icon } from "@iconify/react";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Dialog from "@mui/material/Dialog";
import DialogActions from "@mui/material/DialogActions";
import DialogContent from "@mui/material/DialogContent";
import DialogTitle from "@mui/material/DialogTitle";
import MenuItem from "@mui/material/MenuItem";
import Stack from "@mui/material/Stack";
import TextField from "@mui/material/TextField";
import Typography from "@mui/material/Typography";
import { RefCard } from "components/sections/assistants/ui";

export interface ApproveStepInlineProps {
  title: string;
  fields: { label: string; value: string }[];
  approvers: { id: string; name: string }[];
  requireSecond: boolean;
  onApprove: (overrides: Record<string, string>, secondApproverId?: string) => Promise<void> | void;
  onCancel: () => Promise<void> | void;
  onStop?: () => void;
}

const ApproveStepInline = ({
  title,
  fields,
  approvers,
  requireSecond,
  onApprove,
  onCancel,
  onStop,
}: ApproveStepInlineProps): JSX.Element => {
  const [overrides, setOverrides] = useState<Record<string, string>>(() =>
    Object.fromEntries(fields.map((f) => [f.label, f.value])),
  );
  const [secondApprover, setSecondApprover] = useState<string>("");
  const [busy, setBusy] = useState(false);
  const [editing, setEditing] = useState(false);

  const approve = async (): Promise<void> => {
    if (requireSecond && secondApprover === "") return;
    setBusy(true);
    try {
      await onApprove(overrides, requireSecond ? secondApprover : undefined);
    } finally {
      setBusy(false);
    }
  };

  const [summary, ...previews] = fields;
  return (
    <RefCard sx={{ mt: 1, gap: "10px", border: "1.5px solid var(--color-warn-t)", bgcolor: "var(--color-warn-l)" }}>
      <Typography sx={{ fontWeight: 700 }}>{title}?</Typography>
      {summary !== undefined && <Typography sx={{ fontSize: 13 }}>{overrides[summary.label] ?? summary.value}</Typography>}
      {previews.length > 0 && (
        <Box sx={{ display: "grid", gap: 1, gridTemplateColumns: { xs: "1fr", md: "repeat(3, minmax(0, 1fr))" } }}>
          {previews.map((f) => (
            <RefCard key={f.label} outlined={false} sx={{ p: "10px", gap: "4px", bgcolor: "var(--color-bg2)" }}>
              <Typography sx={{ fontSize: 12, color: "text.secondary" }}>{f.label}</Typography>
              <Typography sx={{ fontSize: 12 }}>{overrides[f.label] ?? f.value}</Typography>
            </RefCard>
          ))}
        </Box>
      )}
      {requireSecond && (
        <Stack direction="row" spacing={1} sx={{ alignItems: "center", flexWrap: "wrap", fontSize: 13 }}>
          <Icon icon="material-symbols:group-outline-rounded" width={18} />
          <span>Over 500 records, so a second approver is needed:</span>
          <TextField
            select
            size="small"
            value={secondApprover}
            onChange={(e) => { setSecondApprover(e.target.value); }}
            slotProps={{ htmlInput: { "aria-label": "Second approver" }, select: { displayEmpty: true } }}
            sx={{ minWidth: 220 }}
          >
            <MenuItem value="" disabled>Choose an approver</MenuItem>
            {approvers.map((a) => (
              <MenuItem key={a.id} value={a.id}>{a.name}</MenuItem>
            ))}
          </TextField>
        </Stack>
      )}
      <Stack direction="row" spacing={1} sx={{ alignItems: "center", flexWrap: "wrap", gap: 1 }}>
        <Button
          variant="contained"
          disabled={busy || (requireSecond && secondApprover === "")}
          startIcon={<Icon icon="material-symbols:check-rounded" width={16} />}
          onClick={() => void approve()}
        >
          Approve
        </Button>
        <Button variant="outlined" startIcon={<Icon icon="material-symbols:edit-outline-rounded" width={16} />} onClick={() => { setEditing(true); }}>
          Edit
        </Button>
        <Button variant="outlined" onClick={() => void onCancel()}>Skip this step</Button>
        <Box sx={{ flex: 1 }} />
        {onStop !== undefined && (
          <Button color="inherit" sx={{ color: "var(--color-err-t)" }} onClick={onStop}>Stop the run</Button>
        )}
      </Stack>
      <Dialog open={editing} onClose={() => { setEditing(false); }} fullWidth maxWidth="xs" slotProps={{ paper: { sx: { borderRadius: "18px" } } }}>
        <DialogTitle sx={{ fontWeight: 700, fontSize: 19 }}>Edit before approving</DialogTitle>
        <DialogContent>
          <Stack spacing={2} sx={{ pt: 0.5 }}>
            {fields.map((f) => (
              <TextField
                key={f.label}
                label={f.label}
                size="small"
                multiline
                value={overrides[f.label] ?? ""}
                onChange={(e) => { setOverrides((s) => ({ ...s, [f.label]: e.target.value })); }}
              />
            ))}
          </Stack>
        </DialogContent>
        <DialogActions sx={{ p: "14px 22px 20px" }}>
          <Button variant="contained" onClick={() => { setEditing(false); }}>Save</Button>
        </DialogActions>
      </Dialog>
    </RefCard>
  );
};

export default ApproveStepInline;
