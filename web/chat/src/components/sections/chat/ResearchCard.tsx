import { Icon } from "@iconify/react";
import { Box, LinearProgress, Stack, Typography } from "@mui/material";
import type { Message } from "components/blocks/types";

interface Props {
  message: Message;
}

const TOTAL_STEPS = 5;

const ResearchCard = ({ message }: Props): JSX.Element | null => {
  const r = message.research_;
  if (!r) return null;
  const done = r.done === true;
  const pct = done ? 100 : Math.min(95, Math.round((r.steps.length / TOTAL_STEPS) * 100));
  return (
    <Box sx={{ border: "1px solid var(--color-line)", borderRadius: 2, p: 1.75, background: "var(--color-surface)" }}>
      <Stack direction="row" spacing={1} sx={{ alignItems: "center", mb: 1 }}>
        <Icon icon="material-symbols:travel-explore-outline-rounded" width={20} />
        <Typography variant="body2" sx={{ fontWeight: 700 }}>
          {done ? "Research complete" : "Researching…"}
        </Typography>
        <Typography variant="caption" color="text.secondary" sx={{ ml: "auto" }}>
          {r.sourcesSeen ?? 0} sources · {r.minutes ?? 1} min
        </Typography>
      </Stack>
      <LinearProgress variant="determinate" value={pct} sx={{ borderRadius: 1, mb: 1 }} />
      <Stack spacing={0.5}>
        {r.steps.map((s, i) => {
          const complete = done || i < r.steps.length - 1;
          return (
            <Stack key={s.step} direction="row" spacing={1} sx={{ alignItems: "center", fontSize: 13.5, color: "var(--color-text2)" }}>
              <Icon
                icon={complete ? "material-symbols:check-circle-rounded" : "material-symbols:progress-activity"}
                width={14}
                style={{ color: complete ? "var(--color-ok)" : "var(--color-primary)" }}
              />
              <span>{s.label}</span>
            </Stack>
          );
        })}
      </Stack>
    </Box>
  );
};

export default ResearchCard;
