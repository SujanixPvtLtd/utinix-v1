import { Icon } from "@iconify/react";
import { Box, Stack, Typography } from "@mui/material";

interface Props {
  typeHint?: string;
}

const UnknownBlockFallback = ({ typeHint }: Props): JSX.Element => (
  <Box
    sx={{
      borderRadius: 2,
      p: 1.5,
      display: "flex",
      gap: 1.5,
      background: "var(--color-warn-l)",
      color: "var(--color-warn-t)",
      border: "1px solid var(--color-line)",
    }}
    role="note"
  >
    <Icon icon="material-symbols:info-outline-rounded" width={20} />
    <Stack spacing={0.25}>
      <Typography variant="body2" sx={{ fontWeight: 600 }}>
        This answer type isn&rsquo;t supported yet
      </Typography>
      <Typography variant="body2">
        If a quote was provided, you&rsquo;ll find it in the citation panel on the right.
        {typeHint ? ` (Block kind: ${typeHint})` : null}
      </Typography>
    </Stack>
  </Box>
);

export default UnknownBlockFallback;
