import { Link as RouterLink } from "react-router";
import { Icon } from "@iconify/react";
import Box from "@mui/material/Box";
import Paper from "@mui/material/Paper";
import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";
import StatusChip from "components/common/StatusChip";

export type ArtifactType = "Document" | "Dashboard" | "Code" | "Diagram" | "App" | "Report";

export interface ArtifactCardData {
  id: string;
  type: ArtifactType;
  title: string;
  updatedAt: string;
  published?: boolean;
}

const typeIcon: Record<ArtifactType, string> = {
  Document: "material-symbols:article-outline-rounded",
  Dashboard: "material-symbols:dashboard-outline-rounded",
  Code: "material-symbols:code-rounded",
  Diagram: "material-symbols:account-tree-outline-rounded",
  App: "material-symbols:widgets-outline-rounded",
  Report: "material-symbols:assessment-outline-rounded",
};

const typeColor: Record<ArtifactType, string> = {
  Document: "var(--color-primary-l)",
  Dashboard: "var(--color-secondary-l)",
  Code: "var(--color-ok-l)",
  Diagram: "var(--color-warn-l)",
  App: "var(--color-primary-l)",
  Report: "var(--color-secondary-l)",
};

const ArtifactCard = ({ a }: { a: ArtifactCardData }): JSX.Element => (
  <Paper
    component={RouterLink}
    to={`/artifact/${a.id}`}
    elevation={0}
    sx={{
      display: "flex",
      flexDirection: "column",
      borderRadius: 3,
      border: "1px solid var(--color-line)",
      overflow: "hidden",
      textDecoration: "none",
      color: "var(--color-text)",
      "&:hover": { boxShadow: "var(--shadow-2)", borderColor: "var(--color-line2)" },
    }}
  >
    <Box
      sx={{
        height: 150,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        bgcolor: typeColor[a.type],
      }}
    >
      <Icon icon={typeIcon[a.type]} width={54} />
    </Box>
    <Stack sx={{ p: 2, gap: 0.5 }}>
      <Typography sx={{ fontWeight: 600 }} noWrap>{a.title}</Typography>
      <Stack direction="row" alignItems="center" spacing={1}>
        <Typography variant="caption" sx={{ color: "text.secondary" }}>
          {a.type} · {a.updatedAt}
        </Typography>
        {a.published === true && <StatusChip tone="ok" label="Published" />}
      </Stack>
    </Stack>
  </Paper>
);

export default ArtifactCard;
