import { Box, Stack, Typography } from "@mui/material";
import type { MathBlockData } from "./types";

const MathBlock = ({ block }: { block: MathBlockData }): JSX.Element => (
  <Stack spacing={0.5}>
    <Box
      sx={{
        p: 1.75,
        borderRadius: 2,
        background: "var(--color-bg2)",
        fontFamily: "ui-serif, Georgia, serif",
        fontSize: 18,
        textAlign: "center",
      }}
    >
      {block.latex}
    </Box>
    {block.where ? (
      <Typography variant="caption" color="text.secondary" sx={{ textAlign: "center" }}>
        where {block.where}
      </Typography>
    ) : null}
  </Stack>
);

export default MathBlock;
