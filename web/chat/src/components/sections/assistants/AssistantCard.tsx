import { Icon } from "@iconify/react";
import Box from "@mui/material/Box";
import Paper from "@mui/material/Paper";
import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";
import StatusChip, { type StatusTone } from "components/common/StatusChip";

export interface AssistantCardData {
  id: string;
  name: string;
  dept: string;
  icon: string;
  desc: string;
  status: "live" | "pilot" | "private" | "pendingApproval";
  uses?: number;
  staffBuilt?: boolean;
  ownedByMe?: boolean;
  madeByMe?: boolean;
}

const statusTone: Record<AssistantCardData["status"], StatusTone> = {
  live: "live",
  pilot: "pilot",
  private: "private",
  pendingApproval: "pendingApproval",
};

const statusLabel: Record<AssistantCardData["status"], string> = {
  live: "Live",
  pilot: "Pilot",
  private: "Private",
  pendingApproval: "Pending approval",
};

export interface AssistantCardProps {
  a: AssistantCardData;
  onOpen?: (a: AssistantCardData) => void;
}

const AssistantCard = ({ a, onOpen }: AssistantCardProps): JSX.Element => (
  <Paper
    component="button"
    type="button"
    onClick={() => onOpen?.(a)}
    elevation={0}
    sx={{
      p: 2.25,
      borderRadius: 3,
      border: "1px solid var(--color-line)",
      bgcolor: "var(--color-surface)",
      textAlign: "left",
      font: "inherit",
      cursor: "pointer",
      color: "var(--color-text)",
      display: "flex",
      flexDirection: "column",
      gap: 1.5,
      "&:hover": { bgcolor: "var(--color-bg2)" },
    }}
  >
    <Stack direction="row" spacing={1.5} sx={{ alignItems: "center" }}>
      <Box
        sx={{
          width: 44,
          height: 44,
          borderRadius: 2,
          bgcolor: a.staffBuilt === true ? "var(--color-secondary-l)" : "var(--color-primary-l)",
          color: a.staffBuilt === true ? "var(--color-secondary-t)" : "var(--color-primary-t)",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        <Icon icon={a.icon || "material-symbols:smart-toy-outline-rounded"} width={22} />
      </Box>
      <Box sx={{ flex: 1 }} />
      <Stack direction="row" sx={{ alignItems: "center", gap: 0.5, flexWrap: "wrap", justifyContent: "flex-end" }}>
        {a.status !== "live" && <StatusChip tone={statusTone[a.status]} label={statusLabel[a.status]} />}
        {a.staffBuilt === true && <StatusChip tone="review" label="Built by staff" />}
        {a.ownedByMe === true && <StatusChip tone="live" label="You own this" />}
      </Stack>
    </Stack>
    <Typography sx={{ fontWeight: 600, fontSize: 16 }}>{a.name}</Typography>
    <Typography
      variant="body2"
      sx={{
        color: "text.secondary",
        display: "-webkit-box",
        WebkitLineClamp: 3,
        // eslint-disable-next-line @typescript-eslint/no-deprecated -- required with WebkitLineClamp for multi-line clamp
        WebkitBoxOrient: "vertical",
        overflow: "hidden",
        minHeight: 60,
        flex: 1,
      }}
    >
      {a.desc}
    </Typography>
    <Typography variant="caption" sx={{ color: "text.secondary" }}>
      {a.dept} · {(a.uses ?? 0).toLocaleString("en-IN")} questions this month
    </Typography>
  </Paper>
);

export default AssistantCard;
