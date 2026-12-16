import { Icon } from "@iconify/react";
import { Box, LinearProgress, Stack, Typography } from "@mui/material";
import type { Message } from "components/blocks/types";

interface Props {
  message: Message;
}

const ResearchCard = ({ message }: Props): JSX.Element | null => {
  const r = message.researchProgress;
  if (!r) return null;
  const pct = r.done ? 100 : Math.min(95, r.steps.length * 18);
  return (
    <Box sx={{ border: "1px solid var(--color-line)", borderRadius: 2, p: 1.75, background: "var(--color-surface)" }}>
      <Stack direction="row" alignItems="center" spacing={1} sx={{ mb: 1 }}>
        <Icon icon="material-symbols:travel-explore-outline-rounded" width={20} />
        <Typography variant="body2" sx={{ fontWeight: 700 }}>
          Deep research
        </Typography>
        <Typography variant="caption" color="text.secondary" sx={{ ml: "auto" }}>
          {r.sources} sources · {r.minutes} min
        </Typography>
      </Stack>
      <LinearProgress variant="determinate" value={pct} sx={{ borderRadius: 1, mb: 1 }} />
      <Stack spacing={0.5}>
        {r.steps.map((s, i) => (
          <Stack key={i} direction="row" spacing={1} alignItems="center" sx={{ fontSize: 13.5, color: "var(--color-text2)" }}>
            <Icon
              icon={r.done || i < r.steps.length - 1 ? "material-symbols:check-circle-rounded" : "material-symbols:progress-activity"}
              width={14}
              style={{ color: r.done || i < r.steps.length - 1 ? "var(--color-ok)" : "var(--color-primary)" }}
            />
            <span>{s}</span>
          </Stack>
        ))}
      </Stack>
    </Box>
  );
};

export default ResearchCard;
