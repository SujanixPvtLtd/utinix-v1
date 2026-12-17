import { Icon } from "@iconify/react";
import { Box, Chip, Stack, Typography } from "@mui/material";
import type { AgentplanBlockData } from "./types";

const kindIcon: Record<AgentplanBlockData["steps"][number][1], string> = {
  read: "material-symbols:search-rounded",
  check: "material-symbols:fact-check-outline-rounded",
  write: "material-symbols:edit-outline-rounded",
  think: "material-symbols:bolt-outline-rounded",
};

const AgentplanBlock = ({ block }: { block: AgentplanBlockData }): JSX.Element => (
  <Box sx={{ border: "1px solid var(--color-line)", borderRadius: 2, p: 1.75, background: "var(--color-surface)" }}>
    <Stack direction="row" spacing={1} sx={{ alignItems: "center" }}>
      <Icon icon="material-symbols:smart-toy-outline-rounded" width={22} />
      <Typography variant="body2" sx={{ fontWeight: 700, flex: 1 }}>
        {block.name}
      </Typography>
      <Chip size="small" label={`L${String(block.level)}`} sx={{ fontWeight: 700 }} />
    </Stack>
    <Stack spacing={0.25} sx={{ mt: 1 }}>
      <Row k="Trigger" v={block.trigger} />
      <Row k="Goal" v={block.goal} />
    </Stack>
    <Stack spacing={0.5} sx={{ mt: 1.25 }}>
      {block.steps.map(([label, kind], i) => (
        <Stack key={i} direction="row" spacing={1} sx={{ alignItems: "center", fontSize: 13.5 }}>
          <Box
            sx={{
              width: 22,
              height: 22,
              borderRadius: 1,
              background: "var(--color-bg2)",
              color: "var(--color-text2)",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <Icon icon={kindIcon[kind]} width={14} />
          </Box>
          <span>{label}</span>
        </Stack>
      ))}
    </Stack>
  </Box>
);

const Row = ({ k, v }: { k: string; v: string }): JSX.Element => (
  <Stack direction="row" spacing={1} sx={{ fontSize: 13.5 }}>
    <Typography variant="caption" color="text.secondary" sx={{ minWidth: 70 }}>
      {k}
    </Typography>
    <span>{v}</span>
  </Stack>
);

export default AgentplanBlock;
