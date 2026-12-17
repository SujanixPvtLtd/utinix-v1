import { Box, Typography } from "@mui/material";
import type { QuoteBlockData } from "./types";

const QuoteBlock = ({ block }: { block: QuoteBlockData }): JSX.Element => (
  <Box
    sx={{
      borderLeft: "3px solid var(--color-secondary)",
      pl: 1.75,
      py: 0.75,
      color: "var(--color-text2)",
    }}
  >
    <Typography variant="body2" sx={{ fontStyle: "italic" }}>
      {block.text}
    </Typography>
    <Typography variant="caption" color="text.secondary" sx={{ mt: 0.5, display: "block" }}>
      — {block.cite}
    </Typography>
  </Box>
);

export default QuoteBlock;
