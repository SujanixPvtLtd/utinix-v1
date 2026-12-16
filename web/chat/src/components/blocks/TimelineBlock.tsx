import { Box, Stack, Typography } from "@mui/material";
import type { TimelineBlockData } from "./types";

const dotColor = (state: TimelineBlockData["items"][number]["state"]): string => {
  if (state === "done") return "var(--color-ok)";
  if (state === "now") return "var(--color-primary)";
  return "var(--color-line2)";
};

const TimelineBlock = ({ block }: { block: TimelineBlockData }): JSX.Element => (
  <Stack sx={{ pl: 0.75 }}>
    {block.items.map((it, i) => (
      <Box key={i} sx={{ display: "flex", gap: 1.5, position: "relative", pb: 2 }}>
        {i < block.items.length - 1 ? (
          <Box
            sx={{
              position: "absolute",
              left: 7,
              top: 18,
              bottom: 0,
              width: "2px",
              background: "var(--color-line2)",
            }}
          />
        ) : null}
        <Box
          sx={{
            width: 16,
            height: 16,
            borderRadius: "50%",
            background: dotColor(it.state),
            boxShadow: `0 0 0 2px ${dotColor(it.state)}`,
            border: "3px solid var(--color-surface)",
            flex: "none",
            mt: 0.25,
            zIndex: 1,
          }}
        />
        <Box sx={{ flex: 1 }}>
          <Stack direction="row" spacing={1} sx={{ alignItems: "center" }}>
            <Typography variant="caption" color="text.secondary">
              {it.when}
            </Typography>
            <Typography variant="body2" sx={{ fontWeight: 600 }}>
              {it.title}
            </Typography>
          </Stack>
          {it.detail ? (
            <Typography variant="body2" color="text.secondary">
              {it.detail}
            </Typography>
          ) : null}
        </Box>
      </Box>
    ))}
  </Stack>
);

export default TimelineBlock;
