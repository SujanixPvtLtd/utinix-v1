import { useState } from "react";
import { useNavigate, useParams } from "react-router";
import useSWR from "swr";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Chip from "@mui/material/Chip";
import InputAdornment from "@mui/material/InputAdornment";
import Skeleton from "@mui/material/Skeleton";
import Stack from "@mui/material/Stack";
import TextField from "@mui/material/TextField";
import { Icon } from "@iconify/react";
import PageHeader from "components/common/PageHeader";
import Tabs from "components/common/Tabs";
import EmptyState from "components/common/EmptyState";
import ArtifactCard, {
  artifactTypes,
  typeIcon,
} from "components/sections/artifacts/ArtifactCard";
import { useDebouncedValue } from "hooks/useDebouncedValue";
import { paths } from "routes/paths";
import type { ArtifactPage, ArtifactType } from "services/api/types";
import type { ArtifactScope } from "services/api/artifacts";

type ListItem = ArtifactPage["items"][number] & { published?: boolean };

const ArtifactsPage = (): JSX.Element => {
  const routeParams = useParams<{ type?: string; kind?: string }>();
  const kind = routeParams.type ?? routeParams.kind;
  const navigate = useNavigate();
  const [scope, setScope] = useState<ArtifactScope>("mine");
  const [q, setQ] = useState("");
  const debouncedQ = useDebouncedValue(q, 200);

  const type = artifactTypes.find((t) => t.toLowerCase() === (kind ?? "").toLowerCase());
  const params = new URLSearchParams({ scope });
  if (type !== undefined) params.set("type", type);
  if (debouncedQ.trim() !== "") params.set("q", debouncedQ.trim());
  const { data, isLoading } = useSWR<{ items: ListItem[] }>(`/artifacts?${params.toString()}`);
  const items = data?.items ?? [];

  const goKind = (t: ArtifactType | null): void => {
    void navigate(paths.artifacts(t === null ? undefined : t.toLowerCase()));
  };

  return (
    <Box sx={{ px: { xs: 2.5, md: 5 }, py: { xs: 3, md: 4 }, maxWidth: 1280, mx: "auto" }}>
      <PageHeader
        title={type === undefined ? "Artifacts" : `${type}s`}
        description="Documents, dashboards, code, diagrams and small apps made in your chats."
        actions={
          <Button
            variant="contained"
            startIcon={<Icon icon="material-symbols:add-rounded" width={18} />}
            onClick={() => void navigate(paths.newChat)}
          >
            Create new
          </Button>
        }
      />

      <Stack
        direction={{ xs: "column", sm: "row" }}
        spacing={2}
        sx={{ justifyContent: "space-between", alignItems: { xs: "stretch", sm: "flex-end" }, borderBottom: "1px solid var(--color-line)", mb: 2.5 }}
      >
        <Box sx={{ "& .MuiTabs-root": { borderBottom: 0 } }}>
          <Tabs
            value={scope}
            onChange={(v) => { setScope(v as ArtifactScope); }}
            items={[
              { value: "mine", label: "My artifacts" },
              { value: "shared", label: "Shared with others" },
              { value: "published", label: "Published" },
            ]}
          />
        </Box>
        <TextField
          size="small"
          placeholder="Search artifacts"
          value={q}
          onChange={(e) => { setQ(e.target.value); }}
          sx={{ mb: 1, width: { xs: "100%", sm: 280 } }}
          slotProps={{
            htmlInput: { "aria-label": "Search artifacts" },
            input: {
              startAdornment: (
                <InputAdornment position="start">
                  <Icon icon="material-symbols:search-rounded" width={18} />
                </InputAdornment>
              ),
            },
          }}
        />
      </Stack>

      <Stack direction="row" spacing={1} useFlexGap sx={{ mb: 3, flexWrap: "wrap" }}>
        <Chip
          label="All"
          onClick={() => { goKind(null); }}
          color={type === undefined ? "primary" : "default"}
          variant={type === undefined ? "filled" : "outlined"}
        />
        {artifactTypes.map((t) => (
          <Chip
            key={t}
            icon={<Icon icon={typeIcon[t]} width={16} />}
            label={`${t}s`}
            onClick={() => { goKind(t); }}
            color={type === t ? "primary" : "default"}
            variant={type === t ? "filled" : "outlined"}
          />
        ))}
      </Stack>

      <Box
        sx={{
          display: "grid",
          gap: 2,
          gridTemplateColumns: { xs: "1fr", sm: "repeat(2, 1fr)", md: "repeat(3, 1fr)" },
        }}
      >
        {isLoading && Array.from({ length: 6 }).map((_, i) => (
          <Skeleton key={i} variant="rounded" height={230} />
        ))}
        {!isLoading && items.map((a) => <ArtifactCard key={a.id} a={a} />)}
      </Box>
      {!isLoading && items.length === 0 && (
        <EmptyState title="Nothing here yet." icon="material-symbols:grid-view-outline-rounded" />
      )}
    </Box>
  );
};

export default ArtifactsPage;
