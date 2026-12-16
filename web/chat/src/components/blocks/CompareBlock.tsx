import { Box, Chip, Stack, Typography } from "@mui/material";
import { Icon } from "@iconify/react";
import type { CompareBlockData } from "./types";

const CompareBlock = ({ block }: { block: CompareBlockData }): JSX.Element => (
  <Box
    sx={{
      display: "grid",
      gap: 1.5,
      gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))",
    }}
  >
    {block.items.map((it, i) => (
      <Stack
        key={i}
        spacing={1}
        sx={{
          p: 1.5,
          borderRadius: 2,
          background: "var(--color-surface)",
          border: it.winner ? "2px solid var(--color-ok)" : "1px solid var(--color-line)",
        }}
      >
        <Stack direction="row" spacing={1} sx={{ alignItems: "center" }}>
          <Typography variant="body2" sx={{ fontWeight: 700, flex: 1 }}>
            {it.title}
          </Typography>
          {it.winner ? (
            <Chip size="small" color="success" label="Pick" sx={{ fontWeight: 600 }} />
          ) : null}
        </Stack>
        {it.sub ? (
          <Typography variant="caption" color="text.secondary">
            {it.sub}
          </Typography>
        ) : null}
        <Stack spacing={0.25}>
          {it.pros.map((p, j) => (
            <Stack key={`p-${String(j)}`} direction="row" spacing={0.75} sx={{ alignItems: "flex-start", fontSize: 13.5, color: "var(--color-ok-t)" }}>
              <Icon icon="material-symbols:check-rounded" width={14} />
              <span>{p}</span>
            </Stack>
          ))}
          {it.cons.map((c, j) => (
            <Stack key={`c-${String(j)}`} direction="row" spacing={0.75} sx={{ alignItems: "flex-start", fontSize: 13.5, color: "var(--color-err-t)" }}>
              <Icon icon="material-symbols:close-rounded" width={14} />
              <span>{c}</span>
            </Stack>
          ))}
        </Stack>
      </Stack>
    ))}
  </Box>
);

export default CompareBlock;
