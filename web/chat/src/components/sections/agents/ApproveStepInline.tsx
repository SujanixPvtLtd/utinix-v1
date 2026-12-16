import { useState } from "react";
import Button from "@mui/material/Button";
import MenuItem from "@mui/material/MenuItem";
import Paper from "@mui/material/Paper";
import Stack from "@mui/material/Stack";
import TextField from "@mui/material/TextField";
import Typography from "@mui/material/Typography";

export interface ApproveStepInlineProps {
  title: string;
  fields: { label: string; value: string }[];
  approvers: { id: string; name: string }[];
  requireSecond: boolean;
  onApprove: (overrides: Record<string, string>, secondApproverId?: string) => Promise<void> | void;
  onCancel: () => Promise<void> | void;
}

const ApproveStepInline = ({
  title,
  fields,
  approvers,
  requireSecond,
  onApprove,
  onCancel,
}: ApproveStepInlineProps): JSX.Element => {
  const [overrides, setOverrides] = useState<Record<string, string>>(() =>
    Object.fromEntries(fields.map((f) => [f.label, f.value])),
  );
  const [secondApprover, setSecondApprover] = useState<string>("");
  const [busy, setBusy] = useState(false);

  const approve = async (): Promise<void> => {
    if (requireSecond && secondApprover === "") return;
    setBusy(true);
    try {
      await onApprove(overrides, requireSecond ? secondApprover : undefined);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Paper
      elevation={0}
      sx={{ p: 2, borderRadius: 2, border: "1.5px solid var(--color-primary)", bgcolor: "var(--color-surface)" }}
    >
      <Typography variant="subtitle2" sx={{ fontWeight: 700, mb: 1 }}>
        Approve: {title}
      </Typography>
      <Stack spacing={1.5}>
        {fields.map((f) => (
          <TextField
            key={f.label}
            label={f.label}
            value={overrides[f.label] ?? ""}
            size="small"
            onChange={(e) => { setOverrides((s) => ({ ...s, [f.label]: e.target.value })); }
            }
          />
        ))}
        {requireSecond && (
          <TextField
            select
            label="Second approver required"
            value={secondApprover}
            size="small"
            onChange={(e) => { setSecondApprover(e.target.value); }}
          >
            {approvers.map((a) => (
              <MenuItem key={a.id} value={a.id}>{a.name}</MenuItem>
            ))}
          </TextField>
        )}
      </Stack>
      <Stack direction="row" spacing={1} sx={{ justifyContent: "flex-end", mt: 2 }}>
        <Button onClick={() => void onCancel()}>Skip this step</Button>
        <Button variant="contained" disabled={busy || (requireSecond && secondApprover === "")} onClick={() => void approve()}>
          Approve
        </Button>
      </Stack>
    </Paper>
  );
};

export default ApproveStepInline;
