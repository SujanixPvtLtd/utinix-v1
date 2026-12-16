import { Link as RouterLink } from "react-router";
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
  uses: number;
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

const AssistantCard = ({ a }: { a: AssistantCardData }): JSX.Element => (
  <Paper
    component={RouterLink}
    to={`/assistant/${a.id}`}
    elevation={0}
    sx={{
      p: 2.25,
      borderRadius: 3,
      bgcolor: "var(--color-bg2)",
      textDecoration: "none",
      color: "var(--color-text)",
      display: "flex",
      flexDirection: "column",
      gap: 1.5,
      "&:hover": { bgcolor: "var(--color-bg3)" },
    }}
  >
    <Stack direction="row" spacing={1.5} alignItems="center">
      <Box
        sx={{
          width: 44,
          height: 44,
          borderRadius: 2,
          bgcolor: "var(--color-primary-l)",
          color: "var(--color-primary-t)",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        <Icon icon={a.icon || "material-symbols:robot-rounded"} width={22} />
      </Box>
      <Stack sx={{ flex: 1, minWidth: 0 }}>
        <Typography sx={{ fontWeight: 600 }} noWrap>{a.name}</Typography>
        <Typography variant="caption" sx={{ color: "text.secondary" }}>{a.dept}</Typography>
      </Stack>
      <StatusChip tone={statusTone[a.status]} label={statusLabel[a.status]} />
    </Stack>
    <Typography
      variant="body2"
      sx={{
        color: "text.secondary",
        display: "-webkit-box",
        WebkitLineClamp: 3,
        WebkitBoxOrient: "vertical",
        overflow: "hidden",
        minHeight: 60,
      }}
    >
      {a.desc}
    </Typography>
    <Typography variant="caption" sx={{ color: "text.secondary" }}>
      {a.uses.toLocaleString()} uses this quarter
    </Typography>
  </Paper>
);

export default AssistantCard;
