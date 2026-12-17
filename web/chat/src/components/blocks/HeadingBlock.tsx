import { Typography } from "@mui/material";
import type { HeadingBlockData } from "./types";

const HeadingBlock = ({ block }: { block: HeadingBlockData }): JSX.Element => (
  <Typography
    component={block.level === 2 ? "h2" : "h3"}
    sx={{
      fontSize: block.level === 2 ? 18 : 16,
      fontWeight: 700,
      m: 0,
      color: "var(--color-text)",
    }}
  >
    {block.text}
  </Typography>
);

export default HeadingBlock;
