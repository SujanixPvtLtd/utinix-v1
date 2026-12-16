import Paper from "@mui/material/Paper";
import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";
import StatusChip from "components/common/StatusChip";

export interface KnowledgeAboutProps {
  sensitivity: "internal" | "restricted";
  sources: { icon: string; name: string; path: string; schedule: string }[];
  owner: string;
  editors: string[];
  usedBy: string[];
}

const KnowledgeAbout = ({
  sensitivity,
  sources,
  owner,
  editors,
  usedBy,
}: KnowledgeAboutProps): JSX.Element => (
  <Stack spacing={3}>
    <Paper elevation={0} sx={{ p: 2.5, borderRadius: 3, bgcolor: "var(--color-bg2)" }}>
      <Stack direction="row" justifyContent="space-between" alignItems="center">
        <Typography variant="subtitle1" sx={{ fontWeight: 700 }}>Sensitivity</Typography>
        <StatusChip
          tone={sensitivity === "restricted" ? "warn" : "neutral"}
          label={sensitivity === "restricted" ? "Restricted" : "Internal"}
        />
      </Stack>
    </Paper>

    <Paper elevation={0} sx={{ p: 2.5, borderRadius: 3, bgcolor: "var(--color-bg2)" }}>
      <Typography variant="subtitle2" sx={{ fontWeight: 700, mb: 1 }}>Sources</Typography>
      <Stack divider={<Box />} spacing={1}>
        {sources.map((s, i) => (
          <Stack key={i} direction="row" alignItems="center" spacing={1.5}>
            <Box sx={{ fontWeight: 500 }}>{s.name}</Box>
            <Typography variant="caption" sx={{ color: "text.secondary", flex: 1 }}>{s.path}</Typography>
            <Typography variant="caption" sx={{ color: "text.secondary" }}>{s.schedule}</Typography>
          </Stack>
        ))}
      </Stack>
    </Paper>

    <Paper elevation={0} sx={{ p: 2.5, borderRadius: 3, bgcolor: "var(--color-bg2)" }}>
      <Typography variant="subtitle2" sx={{ fontWeight: 700, mb: 1 }}>People</Typography>
      <Typography variant="body2"><b>Owner:</b> {owner}</Typography>
      <Typography variant="body2" sx={{ mt: 0.5 }}><b>Editors:</b> {editors.join(", ") || "—"}</Typography>
    </Paper>

    <Paper elevation={0} sx={{ p: 2.5, borderRadius: 3, bgcolor: "var(--color-bg2)" }}>
      <Typography variant="subtitle2" sx={{ fontWeight: 700, mb: 1 }}>Used by</Typography>
      <Typography variant="body2" sx={{ color: "text.secondary" }}>{usedBy.join(", ") || "Not linked to any assistant yet."}</Typography>
    </Paper>
  </Stack>
);

import Box from "@mui/material/Box";
export default KnowledgeAbout;
