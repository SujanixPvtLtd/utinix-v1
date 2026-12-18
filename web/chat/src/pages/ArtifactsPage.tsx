import { useState } from "react";
import { useNavigate, useParams } from "react-router";
import useSWR from "swr";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Skeleton from "@mui/material/Skeleton";
import Stack from "@mui/material/Stack";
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

type ListItem = ArtifactPage["items"][number] & { published?: boolean; codePreview?: string };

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
        direction="row"
        sx={{ flexWrap: "wrap", justifyContent: "space-between", alignItems: "center", borderBottom: "1px solid var(--color-line)" }}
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
        <Box
          component="label"
          sx={{
            display: "flex", alignItems: "center", gap: 1, height: 40, px: 1.75, mb: 1.25, minWidth: 240, borderRadius: "20px",
            bgcolor: "var(--color-bg3)", color: "var(--color-text2)",
          }}
        >
          <Icon icon="material-symbols:search-rounded" width={16} />
          <Box
            component="input"
            placeholder="Search artifacts"
            aria-label="Search artifacts"
            value={q}
            onChange={(e: React.ChangeEvent<HTMLInputElement>) => { setQ(e.target.value); }}
            sx={{ border: 0, bgcolor: "transparent", outline: "none", width: "100%", fontSize: 14, fontFamily: "inherit", color: "var(--color-text)" }}
          />
        </Box>
      </Stack>

      <Stack direction="row" useFlexGap sx={{ flexWrap: "wrap", gap: 1, mt: 3 }}>
        {[null, ...artifactTypes].map((t) => {
          const on = t === null ? type === undefined : type === t;
          return (
            <Box
              key={t ?? "all"}
              component="button"
              type="button"
              onClick={() => { goKind(t); }}
              sx={{
                display: "inline-flex", alignItems: "center", gap: 0.75, height: 30, px: 1.5, borderRadius: "18px", fontSize: 13, fontFamily: "inherit", cursor: "pointer",
                border: "1px solid", borderColor: on ? "var(--color-text)" : "var(--color-line)",
                bgcolor: on ? "var(--color-text)" : "var(--color-bg)", color: on ? "var(--color-bg)" : "var(--color-text)",
                "&:hover": { bgcolor: on ? "var(--color-text)" : "var(--color-bg2)" },
              }}
            >
              {t !== null && <Icon icon={typeIcon[t]} width={14} />}
              {t === null ? "All" : `${t}s`}
            </Box>
          );
        })}
      </Stack>

      <Box
        sx={{
          mt: 3,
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
