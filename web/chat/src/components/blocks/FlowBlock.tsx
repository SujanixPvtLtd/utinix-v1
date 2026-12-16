import { Icon } from "@iconify/react";
import { Box, Stack, Typography } from "@mui/material";
import { Fragment } from "react";
import type { FlowBlockData, FlowNode } from "./types";

const styleFor = (n: FlowNode): { bg: string; fg: string; shape: number } => {
  if (n.kind === "decision") {
    return { bg: "var(--color-secondary-l)", fg: "var(--color-secondary-t)", shape: 18 };
  }
  if (n.kind === "end") {
    return { bg: "var(--color-ok-l)", fg: "var(--color-ok-t)", shape: 10 };
  }
  return { bg: "var(--color-bg2)", fg: "var(--color-text)", shape: 10 };
};

const FlowBlock = ({ block }: { block: FlowBlockData }): JSX.Element => (
  <Box
    sx={{
      display: "flex",
      flexWrap: "wrap",
      alignItems: "center",
      gap: 1,
      p: 1.75,
      border: "1px solid var(--color-line)",
      borderRadius: 2,
      background: "var(--color-surface)",
    }}
  >
    {block.items.map((n, i) => {
      const s = styleFor(n);
      return (
        <Fragment key={i}>
          <Box
            sx={{
              px: 1.5,
              py: 1.25,
              borderRadius: `${String(s.shape)}px`,
              background: s.bg,
              color: s.fg,
              fontSize: 13,
              fontWeight: 500,
              maxWidth: 170,
              textAlign: "center",
            }}
          >
            {n.label}
          </Box>
          {i < block.items.length - 1 ? (
            <Box sx={{ color: "var(--color-text3)" }}>
              <Icon icon="material-symbols:arrow-forward-rounded" width={18} />
            </Box>
          ) : null}
        </Fragment>
      );
    })}
    {block.note ? (
      <Stack sx={{ width: "100%", mt: 1 }}>
        <Typography variant="caption" color="text.secondary">
          {block.note}
        </Typography>
      </Stack>
    ) : null}
  </Box>
);

export default FlowBlock;
