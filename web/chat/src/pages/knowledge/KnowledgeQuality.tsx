import Box from "@mui/material/Box";
import Paper from "@mui/material/Paper";
import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";
import CapacityBar from "components/common/CapacityBar";

export interface KnowledgeQualityProps {
  pagesCleanPct: number;
  tablesPct: number;
  usedBy: { id: string; name: string }[];
}

const KnowledgeQuality = ({ pagesCleanPct, tablesPct, usedBy }: KnowledgeQualityProps): JSX.Element => (
  <Stack spacing={3}>
    <Box sx={{ display: "grid", gap: 2, gridTemplateColumns: { xs: "1fr", sm: "1fr 1fr" } }}>
      <Paper elevation={0} sx={{ p: 2.5, borderRadius: 3, bgcolor: "var(--color-bg2)" }}>
        <Typography variant="caption" sx={{ color: "text.secondary", textTransform: "uppercase" }}>
          Pages clean (post-OCR)
        </Typography>
        <Typography variant="h5" sx={{ fontWeight: 700, mt: 0.5 }}>{pagesCleanPct}%</Typography>
        <CapacityBar usedPct={pagesCleanPct} />
      </Paper>
      <Paper elevation={0} sx={{ p: 2.5, borderRadius: 3, bgcolor: "var(--color-bg2)" }}>
        <Typography variant="caption" sx={{ color: "text.secondary", textTransform: "uppercase" }}>
          Tables extracted
        </Typography>
        <Typography variant="h5" sx={{ fontWeight: 700, mt: 0.5 }}>{tablesPct}%</Typography>
        <CapacityBar usedPct={tablesPct} />
      </Paper>
    </Box>
    <Paper elevation={0} sx={{ p: 2.5, borderRadius: 3, bgcolor: "var(--color-bg2)" }}>
      <Typography variant="subtitle2" sx={{ fontWeight: 700, mb: 1 }}>Used by</Typography>
      <Stack direction="row" spacing={1} sx={{ flexWrap: "wrap", gap: 1 }}>
        {usedBy.map((u) => (
          <Box
            key={u.id}
            sx={{
              px: 1.25,
              py: 0.5,
              borderRadius: 999,
              bgcolor: "var(--color-primary-l)",
              color: "var(--color-primary-t)",
              fontSize: 13,
            }}
          >
            {u.name}
          </Box>
        ))}
      </Stack>
    </Paper>
  </Stack>
);

export default KnowledgeQuality;
