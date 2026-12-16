import { Box, Typography } from "@mui/material";
import type { KvBlockData } from "./types";

const KvBlock = ({ block }: { block: KvBlockData }): JSX.Element => (
  <Box
    sx={{
      display: "grid",
      gridTemplateColumns: "150px 1fr",
      gap: "6px 14px",
      "@media (max-width: 620px)": { gridTemplateColumns: "1fr" },
    }}
  >
    {block.items.flatMap(([k, v], i) => [
      <Typography key={`k-${String(i)}`} variant="caption" color="text.secondary">
        {k}
      </Typography>,
      <Typography key={`v-${String(i)}`} variant="body2">
        {v}
      </Typography>,
    ])}
  </Box>
);

export default KvBlock;
