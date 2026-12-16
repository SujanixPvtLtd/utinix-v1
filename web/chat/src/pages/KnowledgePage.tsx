import { useParams } from "react-router";
import useSWR from "swr";
import Box from "@mui/material/Box";
import Skeleton from "@mui/material/Skeleton";
import Stack from "@mui/material/Stack";
import PageHeader from "components/common/PageHeader";
import Tabs from "components/common/Tabs";
import KnowledgeCard, {
  type KnowledgeCardData,
} from "components/sections/knowledge/KnowledgeCard";
import { useState } from "react";
import Paper from "@mui/material/Paper";
import Typography from "@mui/material/Typography";

const KnowledgePage = (): JSX.Element => {
  const { view } = useParams<{ view?: string }>();
  const [tab, setTab] = useState<string>(view === "review" ? "review" : "all");
  const { data, isLoading } = useSWR<{ items: KnowledgeCardData[] }>(
    tab === "all" ? "/knowledge" : "/knowledge?review=1",
  );

  return (
    <Box sx={{ px: { xs: 2.5, md: 5 }, py: { xs: 3, md: 4 }, maxWidth: 1280, mx: "auto" }}>
      <PageHeader
        title="Knowledge"
        description="Department collections curated by owners and editors."
      />
      <Tabs
        value={tab}
        onChange={setTab}
        items={[
          { value: "all", label: "All collections" },
          { value: "review", label: "Review queue" },
        ]}
      />

      {tab === "all" && (
        <Box
          sx={{
            mt: 3,
            display: "grid",
            gap: 2,
            gridTemplateColumns: { xs: "1fr", sm: "repeat(2, 1fr)", md: "repeat(3, 1fr)" },
          }}
        >
          {isLoading && Array.from({ length: 6 }).map((_, i) => (
            <Skeleton key={i} variant="rounded" height={160} />
          ))}
          {!isLoading && (data?.items ?? []).map((k) => <KnowledgeCard key={k.id} k={k} />)}
        </Box>
      )}

      {tab === "review" && (
        <Stack sx={{ mt: 3 }} spacing={2}>
          <Paper elevation={0} sx={{ p: 2.5, borderRadius: 3, bgcolor: "var(--color-bg2)" }}>
            <Typography variant="subtitle1" sx={{ fontWeight: 700 }}>Pending reviews across your collections</Typography>
            <Typography variant="body2" sx={{ color: "text.secondary" }}>
              Open a collection to review suggestions.
            </Typography>
          </Paper>
        </Stack>
      )}
    </Box>
  );
};

export default KnowledgePage;
