import { Icon } from "@iconify/react";
import { Box, Stack, Typography } from "@mui/material";
import type { PhotoBlockData } from "./types";

const PhotoBlock = ({ block }: { block: PhotoBlockData }): JSX.Element => (
  <Stack spacing={0.75}>
    <Box
      sx={{
        aspectRatio: "16 / 9",
        borderRadius: 2,
        background: "var(--color-bg2)",
        border: "1px solid var(--color-line)",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        color: "var(--color-text3)",
      }}
    >
      <Stack spacing={0.5} sx={{ alignItems: "center" }}>
        <Icon icon="material-symbols:image-outline-rounded" width={28} />
        <Typography variant="caption">Preview</Typography>
      </Stack>
    </Box>
    <Typography variant="caption" color="text.secondary">
      {block.caption}
    </Typography>
  </Stack>
);

export default PhotoBlock;
