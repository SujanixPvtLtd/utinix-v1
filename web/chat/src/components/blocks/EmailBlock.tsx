import { Box, Stack, Typography } from "@mui/material";
import type { EmailBlockData } from "./types";

const EmailBlock = ({ block }: { block: EmailBlockData }): JSX.Element => (
  <Box sx={{ border: "1px solid var(--color-line2)", borderRadius: 2, background: "var(--color-surface)", overflow: "hidden" }}>
    <Stack spacing={0.5} sx={{ p: 1.5, borderBottom: "1px solid var(--color-line)", fontSize: 13.5 }}>
      <Row k="To" v={block.to} />
      {block.cc ? <Row k="Cc" v={block.cc} /> : null}
      <Row k="Subject" v={block.subject} />
    </Stack>
    <Typography component="pre" sx={{ m: 0, p: 2, whiteSpace: "pre-wrap", fontFamily: "inherit", fontSize: 14.5 }}>
      {block.body}
    </Typography>
  </Box>
);

const Row = ({ k, v }: { k: string; v: string }): JSX.Element => (
  <Stack direction="row" spacing={1}>
    <Typography variant="caption" color="text.secondary" sx={{ minWidth: 70 }}>
      {k}
    </Typography>
    <Typography variant="body2">{v}</Typography>
  </Stack>
);

export default EmailBlock;
