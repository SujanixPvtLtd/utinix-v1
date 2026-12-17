import { Icon } from "@iconify/react";
import { Box, Button, Stack, Typography } from "@mui/material";
import type { FileBlockData } from "./types";

function download(filename: string, csv: string): void {
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

const FileBlock = ({ block }: { block: FileBlockData }): JSX.Element => (
  <Stack
    direction="row"
    spacing={1.5}
    sx={{ alignItems: "center",
      p: 1.5,
      borderRadius: 2,
      border: "1px solid var(--color-line)",
      background: "var(--color-surface)",
    }}
  >
    <Box
      sx={{
        width: 40,
        height: 40,
        borderRadius: 1.25,
        background: "var(--color-primary-l)",
        color: "var(--color-primary-t)",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        fontSize: 11,
        fontWeight: 700,
      }}
    >
      {block.fileType.slice(0, 3).toUpperCase()}
    </Box>
    <Stack sx={{ flex: 1, minWidth: 0 }}>
      <Typography variant="body2" sx={{ fontWeight: 600 }}>
        {block.name}
      </Typography>
      <Typography variant="caption" color="text.secondary">
        {block.detail}
      </Typography>
    </Stack>
    {block.csv ? (
      <Button
        size="small"
        startIcon={<Icon icon="material-symbols:download-rounded" width={16} />}
        onClick={() => { download(block.name, block.csv ?? ""); }}
      >
        Download
      </Button>
    ) : null}
  </Stack>
);

export default FileBlock;
