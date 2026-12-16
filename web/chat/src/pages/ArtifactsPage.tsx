import { useState } from "react";
import { useParams } from "react-router";
import useSWR from "swr";
import Box from "@mui/material/Box";
import Chip from "@mui/material/Chip";
import Skeleton from "@mui/material/Skeleton";
import Stack from "@mui/material/Stack";
import PageHeader from "components/common/PageHeader";
import ArtifactCard, {
  type ArtifactCardData,
  type ArtifactType,
} from "components/sections/artifacts/ArtifactCard";

const types: ArtifactType[] = ["Document", "Dashboard", "Code", "Diagram", "App", "Report"];

const ArtifactsPage = (): JSX.Element => {
  const params = useParams<{ type?: string }>();
  const [filter, setFilter] = useState<string | null>(params.type ?? null);
  const { data, isLoading } = useSWR<{ items: ArtifactCardData[] }>(
    filter !== null ? `/artifacts?type=${filter}` : "/artifacts",
  );

  const items = data?.items ?? [];

  return (
    <Box sx={{ px: { xs: 2.5, md: 5 }, py: { xs: 3, md: 4 }, maxWidth: 1280, mx: "auto" }}>
      <PageHeader title="Artifacts" description="Documents, dashboards and apps built with Utinix AI." />

      <Stack direction="row" spacing={1} sx={{ mb: 3, flexWrap: "wrap", gap: 1 }}>
        <Chip
          label="All"
          color={filter === null ? "primary" : "default"}
          onClick={() => setFilter(null)}
          variant={filter === null ? "filled" : "outlined"}
        />
        {types.map((t) => (
          <Chip
            key={t}
            label={t}
            color={filter === t ? "primary" : "default"}
            onClick={() => setFilter(t)}
            variant={filter === t ? "filled" : "outlined"}
          />
        ))}
      </Stack>

      <Box
        sx={{
          display: "grid",
          gap: 2,
          gridTemplateColumns: { xs: "1fr", sm: "repeat(2, 1fr)", md: "repeat(3, 1fr)", lg: "repeat(4, 1fr)" },
        }}
      >
        {isLoading && Array.from({ length: 8 }).map((_, i) => (
          <Skeleton key={i} variant="rounded" height={220} />
        ))}
        {!isLoading && items.map((a) => <ArtifactCard key={a.id} a={a} />)}
      </Box>
    </Box>
  );
};

export default ArtifactsPage;
