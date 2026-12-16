import { Link as RouterLink } from "react-router";
import Box from "@mui/material/Box";
import Paper from "@mui/material/Paper";
import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";
import { Icon } from "@iconify/react";
import StatusChip from "components/common/StatusChip";

export interface KnowledgeCardData {
  id: string;
  name: string;
  dept: string;
  sensitivity: "internal" | "restricted";
  count: number;
  owner: string;
  noAccess?: boolean;
}

const KnowledgeCard = ({ k }: { k: KnowledgeCardData }): JSX.Element => (
  <Paper
    component={RouterLink}
    to={`/knowledge/${k.id}`}
    elevation={0}
    sx={{
      p: 2.25,
      borderRadius: 3,
      bgcolor: "var(--color-bg2)",
      textDecoration: "none",
      color: "var(--color-text)",
      display: "flex",
      flexDirection: "column",
      gap: 1,
      "&:hover": { bgcolor: "var(--color-bg3)" },
    }}
  >
    <Stack direction="row" spacing={1.5} alignItems="center">
      <Box
        sx={{
          width: 40,
          height: 40,
          borderRadius: 1.5,
          bgcolor: "var(--color-secondary-l)",
          color: "var(--color-secondary-t)",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        <Icon icon="material-symbols:menu-book-outline-rounded" width={22} />
      </Box>
      <Stack sx={{ flex: 1, minWidth: 0 }}>
        <Typography sx={{ fontWeight: 600 }} noWrap>{k.name}</Typography>
        <Typography variant="caption" sx={{ color: "text.secondary" }}>{k.dept}</Typography>
      </Stack>
      <StatusChip
        tone={k.sensitivity === "restricted" ? "warn" : "neutral"}
        label={k.sensitivity === "restricted" ? "Restricted" : "Internal"}
      />
    </Stack>
    <Typography variant="body2" sx={{ color: "text.secondary" }}>
      Owner: {k.owner}
    </Typography>
    <Typography variant="caption" sx={{ color: "text.secondary" }}>
      {k.count} documents
    </Typography>
    {k.noAccess === true && (
      <StatusChip tone="err" label="You don't have access" />
    )}
  </Paper>
);

export default KnowledgeCard;
