import { Icon } from "@iconify/react";
import { Box, Button, Stack, Typography } from "@mui/material";
import { useChat } from "providers/ChatProvider";
import type { ArtBlockData } from "./types";

const ArtBlock = ({ block }: { block: ArtBlockData }): JSX.Element => {
  const { openArtifact } = useChat();
  return (
    <Button
      onClick={() => { openArtifact(block.artifactId); }}
      sx={{
        justifyContent: "flex-start",
        alignItems: "center",
        gap: 1.5,
        p: 1.5,
        borderRadius: 2,
        border: "1px solid var(--color-line2)",
        background: "var(--color-surface)",
        color: "var(--color-text)",
        maxWidth: 480,
        width: "100%",
        textAlign: "left",
        textTransform: "none",
        "&:hover": { borderColor: "var(--color-primary)", background: "var(--color-surface)" },
      }}
    >
      <Box
        sx={{
          width: 40,
          height: 40,
          borderRadius: 1.5,
          background: "var(--color-primary-l)",
          color: "var(--color-primary-t)",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        <Icon icon="material-symbols:description-outline-rounded" width={22} />
      </Box>
      <Stack spacing={0.25} sx={{ flex: 1, minWidth: 0 }}>
        <Typography variant="body2" sx={{ fontWeight: 600 }}>
          Open artifact
        </Typography>
        <Typography variant="caption" color="text.secondary">
          View preview, versions and publish controls
        </Typography>
      </Stack>
      <Icon icon="material-symbols:chevron-right-rounded" width={22} />
    </Button>
  );
};

export default ArtBlock;
