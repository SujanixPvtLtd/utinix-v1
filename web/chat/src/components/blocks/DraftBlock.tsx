import { Icon } from "@iconify/react";
import { Box, Button, Stack, Typography } from "@mui/material";
import { useState } from "react";
import type { DraftBlockData } from "./types";
import { copyText } from "lib/clipboard";

const DraftBlock = ({ block }: { block: DraftBlockData }): JSX.Element => {
  const [copied, setCopied] = useState(false);
  const copy = async (): Promise<void> => {
    if (!(await copyText(block.body))) return; // say "Copied" only when it did
    setCopied(true);
    window.setTimeout(() => { setCopied(false); }, 1500);
  };
  return (
    <Box
      sx={{
        border: "1px solid var(--color-line)",
        borderRadius: 2,
        background: "var(--color-surface)",
      }}
    >
      <Stack direction="row" spacing={1} sx={{ alignItems: "center", px: 1.75, py: 1, borderBottom: "1px solid var(--color-line)" }}>
        <Typography variant="body2" sx={{ flex: 1, fontWeight: 600 }}>
          {block.title}
        </Typography>
        <Button
          size="small"
          variant="text"
          onClick={() => void copy()}
          startIcon={
            <Icon
              icon={copied ? "material-symbols:check-rounded" : "material-symbols:content-copy-outline-rounded"}
              width={16}
            />
          }
        >
          {copied ? "Copied" : "Copy"}
        </Button>
      </Stack>
      <Box
        component="pre"
        sx={{
          m: 0,
          p: 2,
          whiteSpace: "pre-wrap",
          fontFamily: "inherit",
          fontSize: 14,
          lineHeight: 1.6,
        }}
      >
        {block.body}
      </Box>
    </Box>
  );
};

export default DraftBlock;
