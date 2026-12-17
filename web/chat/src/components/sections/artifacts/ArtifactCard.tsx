import { Link as RouterLink } from "react-router";
import { Icon } from "@iconify/react";
import Box from "@mui/material/Box";
import Paper from "@mui/material/Paper";
import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";
import StatusChip from "components/common/StatusChip";
import { paths } from "routes/paths";
import { relativeTime } from "lib/relativeTime";
import type { ArtifactType } from "services/api/types";

export type { ArtifactType };

export interface ArtifactCardData {
  id: string;
  type: ArtifactType;
  title: string;
  updatedAt?: string;
  published?: boolean;
}

export const artifactTypes: ArtifactType[] = ["Document", "Dashboard", "Code", "Diagram", "App", "Report"];

export const typeIcon: Record<ArtifactType, string> = {
  Document: "material-symbols:article-outline-rounded",
  Dashboard: "material-symbols:bar-chart-rounded",
  Code: "material-symbols:code-rounded",
  Diagram: "material-symbols:account-tree-outline-rounded",
  App: "material-symbols:widgets-outline-rounded",
  Report: "material-symbols:assessment-outline-rounded",
};

const thumbBg: Record<ArtifactType, string> = {
  Document: "var(--color-bg2)",
  Dashboard: "var(--color-secondary-l)",
  Code: "#1f1d1d",
  Diagram: "var(--color-ok-l)",
  App: "var(--color-primary-l)",
  Report: "var(--color-bg2)",
};

const Line = ({ w, c = "var(--color-line2)", h = 5 }: { w: string; c?: string; h?: number }): JSX.Element => (
  <Box sx={{ height: h, width: w, bgcolor: c, borderRadius: 0.5 }} />
);

const Thumb = ({ type }: { type: ArtifactType }): JSX.Element => {
  if (type === "Dashboard") {
    return (
      <Stack direction="row" spacing={1} sx={{ alignItems: "flex-end", height: 70 }}>
        {[38, 54, 42, 64, 48, 70].map((h, i) => (
          <Box key={i} sx={{ width: 16, height: h, borderRadius: "3px 3px 0 0", bgcolor: i === 5 ? "var(--color-primary)" : "var(--color-secondary-m, #c8a77a)" }} />
        ))}
      </Stack>
    );
  }
  if (type === "Code") {
    return (
      <Stack spacing={0.75} sx={{ width: "70%" }}>
        <Line w="55%" c="#8c7a5a" /><Line w="85%" c="#5b5b5b" /><Line w="70%" c="#5b5b5b" /><Line w="40%" c="#8c7a5a" /><Line w="80%" c="#5b5b5b" />
      </Stack>
    );
  }
  if (type === "Diagram") {
    return (
      <Stack direction="row" spacing={0.75} sx={{ alignItems: "center" }}>
        {["Read", "OCR", "Validate", "Bill"].map((l, i) => (
          <Box key={l} sx={{ px: 1, py: 0.5, borderRadius: 1, fontSize: 10, bgcolor: i === 2 ? "var(--color-ok-t)" : "var(--color-surface)", color: i === 2 ? "#fff" : "var(--color-text)" }}>{l}</Box>
        ))}
      </Stack>
    );
  }
  if (type === "App") {
    return (
      <Box sx={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 0.75, width: 120 }}>
        {[0, 1, 2, 3].map((i) => (
          <Box key={i} sx={{ height: 24, borderRadius: 1, bgcolor: i === 2 ? "var(--color-primary)" : "var(--color-surface)" }} />
        ))}
      </Box>
    );
  }
  return (
    <Stack spacing={0.75} sx={{ width: 120, p: 1.25, bgcolor: "var(--color-surface)", borderRadius: 1 }}>
      <Line w="35%" c="var(--color-primary)" /><Line w="85%" c="var(--color-text2)" h={6} /><Line w="95%" /><Line w="70%" /><Line w="80%" />
    </Stack>
  );
};

const ArtifactCard = ({ a }: { a: ArtifactCardData }): JSX.Element => (
  <Paper
    component={RouterLink}
    to={paths.artifact(a.id)}
    elevation={0}
    sx={{
      display: "flex",
      flexDirection: "column",
      borderRadius: 3,
      border: "1px solid var(--color-line)",
      overflow: "hidden",
      textDecoration: "none",
      color: "var(--color-text)",
      bgcolor: "var(--color-surface)",
      "&:hover": { boxShadow: "var(--shadow-2)", borderColor: "var(--color-line2)" },
    }}
  >
    <Box sx={{ height: 150, display: "flex", alignItems: "center", justifyContent: "center", bgcolor: thumbBg[a.type] }}>
      <Thumb type={a.type} />
    </Box>
    <Stack sx={{ p: 2, gap: 0.5 }}>
      <Typography sx={{ fontWeight: 600 }} noWrap>{a.title}</Typography>
      <Stack direction="row" spacing={0.75} sx={{ alignItems: "center", color: "text.secondary" }}>
        <Icon icon={typeIcon[a.type]} width={14} />
        <Typography variant="caption">
          {a.type} - {relativeTime(a.updatedAt)}
        </Typography>
        {a.published === true && <StatusChip tone="ok" label="Published" />}
      </Stack>
    </Stack>
  </Paper>
);

export default ArtifactCard;
