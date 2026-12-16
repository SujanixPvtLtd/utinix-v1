import { Box, Stack, Typography } from "@mui/material";
import { Icon } from "@iconify/react";
import type { KpisBlockData } from "./types";

const KpisBlock = ({ block }: { block: KpisBlockData }): JSX.Element => (
  <Box
    sx={{
      display: "grid",
      gap: 1.25,
      gridTemplateColumns: "repeat(auto-fit, minmax(140px, 1fr))",
    }}
  >
    {block.items.map((it, i) => (
      <Box key={i} sx={{ p: 1.5, borderRadius: 2, background: "var(--color-bg2)" }}>
        <Typography variant="caption" color="text.secondary">
          {it.label}
        </Typography>
        <Typography variant="h5" sx={{ fontWeight: 700, lineHeight: 1.2, mt: 0.5 }}>
          {it.value}
        </Typography>
        {it.delta ? (
          <Stack
            direction="row"
            alignItems="center"
            spacing={0.25}
            sx={{
              mt: 0.5,
              fontSize: 12,
              fontWeight: 600,
              color: it.direction === "down" ? "var(--color-err-t)" : "var(--color-ok-t)",
            }}
          >
            <Icon
              icon={
                it.direction === "down"
                  ? "material-symbols:arrow-downward-rounded"
                  : "material-symbols:arrow-upward-rounded"
              }
              width={14}
            />
            <span>{it.delta}</span>
          </Stack>
        ) : null}
      </Box>
    ))}
  </Box>
);

export default KpisBlock;
