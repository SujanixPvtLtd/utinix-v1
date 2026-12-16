import { Icon } from "@iconify/react";
import { Box, Button, Chip, IconButton, Stack, Tab, Tabs, Typography } from "@mui/material";
import { useState } from "react";
import useSWR from "swr";
import { useChat } from "providers/ChatProvider";
import type { Artifact } from "services/api/types";

interface Props {
  artifactId: string;
}

const ArtifactPanel = ({ artifactId }: Props): JSX.Element => {
  const { closeArtifact } = useChat();
  const { data } = useSWR<Artifact>(`/artifacts/${artifactId}`);
  const [tab, setTab] = useState<"preview" | "source">("preview");

  return (
    <Box
      sx={{
        width: { xs: "100%", lg: "48%" },
        minWidth: 420,
        borderLeft: "1px solid var(--color-line)",
        background: "var(--color-bg2)",
        display: "flex",
        flexDirection: "column",
      }}
    >
      <Stack
        direction="row"
        spacing={1}
        sx={{ alignItems: "center", height: 64, px: 2.25, background: "var(--color-bg)", borderBottom: "1px solid var(--color-line)" }}
      >
        <Icon icon="material-symbols:description-outline-rounded" width={20} />
        <Stack sx={{ flex: 1, minWidth: 0 }}>
          <Typography variant="body2" sx={{ fontWeight: 700, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
            {data?.title ?? "Artifact"}
          </Typography>
          <Typography variant="caption" color="text.secondary">
            {data?.type ?? ""}
          </Typography>
        </Stack>
        <Chip size="small" label={`v${String(data?.versions ?? 1)}`} />
        <Button size="small" variant="outlined" startIcon={<Icon icon="material-symbols:share-outline-rounded" width={16} />}>
          Publish
        </Button>
        <IconButton size="small" onClick={closeArtifact} aria-label="Close artifact">
          <Icon icon="material-symbols:close-rounded" width={20} />
        </IconButton>
      </Stack>
      <Tabs
        value={tab}
        onChange={(_, v: "preview" | "source") => { setTab(v); }}
        sx={{ borderBottom: "1px solid var(--color-line)", px: 1.5, minHeight: 36, "& .MuiTab-root": { minHeight: 36, fontSize: 13, textTransform: "none" } }}
      >
        <Tab label="Preview" value="preview" />
        <Tab label="Source" value="source" />
      </Tabs>
      <Box sx={{ flex: 1, overflowY: "auto", p: 3 }}>
        {tab === "preview" ? (
          <Box
            sx={{
              background: "var(--color-surface)",
              borderRadius: 1,
              boxShadow: "var(--shadow-1)",
              p: 4,
              maxWidth: 680,
              mx: "auto",
              fontSize: 14.5,
              lineHeight: 1.65,
              whiteSpace: "pre-wrap",
            }}
          >
            {data?.code ?? "Loading artifact preview…"}
          </Box>
        ) : (
          <Box
            component="pre"
            sx={{
              m: 0,
              p: 2,
              background: "var(--color-code-bg)",
              color: "var(--color-code-t)",
              borderRadius: 1,
              fontFamily: "var(--font-mono)",
              fontSize: 13,
              overflowX: "auto",
            }}
          >
            {data?.code ?? ""}
          </Box>
        )}
      </Box>
    </Box>
  );
};

export default ArtifactPanel;
