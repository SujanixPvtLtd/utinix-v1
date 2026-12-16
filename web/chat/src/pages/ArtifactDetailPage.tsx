import { useState } from "react";
import { useParams } from "react-router";
import useSWR from "swr";
import { Icon } from "@iconify/react";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Paper from "@mui/material/Paper";
import Stack from "@mui/material/Stack";
import Tab from "@mui/material/Tab";
import Tabs from "@mui/material/Tabs";
import Typography from "@mui/material/Typography";
import PageHeader from "components/common/PageHeader";
import StatusChip from "components/common/StatusChip";
import PublishDialog from "components/sections/artifacts/PublishDialog";
import ShareArtifactDialog from "components/sections/artifacts/ShareArtifactDialog";

interface ArtifactDetail {
  id: string;
  title: string;
  type: string;
  updatedAt: string;
  by: string;
  visibility: string;
  versions: number;
  code: string;
  previewText: string;
}

const ArtifactDetailPage = (): JSX.Element => {
  const { id = "" } = useParams<{ id: string }>();
  const { data } = useSWR<ArtifactDetail>(id === "" ? null : `/artifacts/${id}`);
  const [tab, setTab] = useState<"preview" | "source">("preview");
  const [publishOpen, setPublishOpen] = useState(false);
  const [shareOpen, setShareOpen] = useState(false);

  return (
    <Box sx={{ px: { xs: 2.5, md: 5 }, py: { xs: 3, md: 4 }, maxWidth: 1280, mx: "auto" }}>
      <PageHeader
        title={data?.title ?? "Artifact"}
        description={data === undefined ? undefined : `${data.type} · updated ${data.updatedAt} by ${data.by}`}
        actions={
          <>
            <Button
              startIcon={<Icon icon="material-symbols:share-outline-rounded" width={18} />}
              onClick={() => setShareOpen(true)}
            >
              Share
            </Button>
            <Button
              variant="contained"
              startIcon={<Icon icon="material-symbols:ios-share-rounded" width={18} />}
              onClick={() => setPublishOpen(true)}
            >
              Publish
            </Button>
          </>
        }
      />

      <Box sx={{ display: "grid", gap: 3, gridTemplateColumns: { xs: "1fr", lg: "2fr 1fr" } }}>
        <Paper
          elevation={0}
          sx={{ p: 3, borderRadius: 3, border: "1px solid var(--color-line)", bgcolor: "var(--color-surface)" }}
        >
          <Tabs value={tab} onChange={(_, v: "preview" | "source") => setTab(v)} sx={{ mb: 2 }}>
            <Tab value="preview" label="Preview" />
            <Tab value="source" label="Source" />
          </Tabs>
          {tab === "preview" ? (
            <Typography sx={{ whiteSpace: "pre-wrap", lineHeight: 1.7 }}>
              {data?.previewText ?? "Loading…"}
            </Typography>
          ) : (
            <Box
              component="pre"
              sx={{
                m: 0,
                p: 2,
                borderRadius: 2,
                bgcolor: "var(--color-code-bg)",
                color: "var(--color-code-t)",
                overflowX: "auto",
                fontSize: 13,
                lineHeight: 1.55,
              }}
            >
              {data?.code ?? ""}
            </Box>
          )}
        </Paper>

        <Stack spacing={2}>
          <Paper elevation={0} sx={{ p: 2.5, borderRadius: 3, bgcolor: "var(--color-bg2)" }}>
            <Typography variant="subtitle2" sx={{ fontWeight: 700, mb: 1 }}>Details</Typography>
            <Stack spacing={1}>
              <Row label="Type" value={data?.type ?? "—"} />
              <Row label="Visibility" value={data?.visibility ?? "—"} />
              <Row label="Versions" value={data === undefined ? "—" : String(data.versions)} />
            </Stack>
          </Paper>
          <Paper elevation={0} sx={{ p: 2.5, borderRadius: 3, bgcolor: "var(--color-bg2)" }}>
            <Typography variant="subtitle2" sx={{ fontWeight: 700, mb: 1 }}>Status</Typography>
            <StatusChip tone="live" label="Current version" />
          </Paper>
          <Button variant="outlined" startIcon={<Icon icon="material-symbols:edit-rounded" width={18} />}>
            Continue editing in chat
          </Button>
        </Stack>
      </Box>

      <PublishDialog
        open={publishOpen}
        onClose={() => setPublishOpen(false)}
        onPublish={async () => ({ url: `https://utinix.internal/a/${id}` })}
      />
      <ShareArtifactDialog
        open={shareOpen}
        onClose={() => setShareOpen(false)}
        candidates={[]}
        onShare={async () => ({ url: `https://utinix.internal/a/${id}` })}
      />
    </Box>
  );
};

const Row = ({ label, value }: { label: string; value: string }): JSX.Element => (
  <Stack direction="row" justifyContent="space-between">
    <Typography variant="body2" sx={{ color: "text.secondary" }}>{label}</Typography>
    <Typography variant="body2" sx={{ fontWeight: 500 }}>{value}</Typography>
  </Stack>
);

export default ArtifactDetailPage;
