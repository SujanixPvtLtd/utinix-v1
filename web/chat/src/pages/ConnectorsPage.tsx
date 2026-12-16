import { useMemo, useState } from "react";
import { useParams } from "react-router";
import useSWR from "swr";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Chip from "@mui/material/Chip";
import Skeleton from "@mui/material/Skeleton";
import Stack from "@mui/material/Stack";
import { Icon } from "@iconify/react";
import PageHeader from "components/common/PageHeader";
import ConnectorCard, {
  type ConnectorCardData,
} from "components/sections/connectors/ConnectorCard";
import ConnectorDetailDrawer, {
  type ConnectorDetail,
  type ToolPolicy,
} from "components/sections/connectors/ConnectorDetailDrawer";
import AddCustomConnectorDialog from "components/sections/connectors/AddCustomConnectorDialog";

const categories = ["data", "documents", "communication", "work-tracking", "custom-mcp"] as const;

const ConnectorsPage = (): JSX.Element => {
  const { category } = useParams<{ category?: string }>();
  const [filter, setFilter] = useState<string | null>(category ?? null);
  const [status, setStatus] = useState<"all" | "connected" | "available">("all");
  const [openId, setOpenId] = useState<string | null>(null);
  const [customOpen, setCustomOpen] = useState(false);

  const { data, isLoading, mutate } = useSWR<{ items: ConnectorCardData[] }>(
    `/connectors?category=${filter ?? ""}`,
  );

  const items = useMemo(() => {
    const all = data?.items ?? [];
    if (status === "all") return all;
    if (status === "connected") return all.filter((c) => c.status === "connected");
    return all.filter((c) => c.status === "available");
  }, [data, status]);

  const { data: detail } = useSWR<ConnectorDetail>(openId === null ? null : `/connectors/${openId}`);

  const setPolicy = async (tool: string, policy: ToolPolicy): Promise<void> => {
    if (openId === null) return;
    await fetch(`/api/v1/connectors/${openId}/tools/${tool}`, {
      method: "PATCH",
      credentials: "include",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ policy }),
    });
  };

  return (
    <Box sx={{ px: { xs: 2.5, md: 5 }, py: { xs: 3, md: 4 }, maxWidth: 1280, mx: "auto" }}>
      <PageHeader
        title="Connectors"
        description="Add systems the assistants can read from and act on."
        actions={
          <Button
            variant="contained"
            startIcon={<Icon icon="material-symbols:add-rounded" width={18} />}
            onClick={() => setCustomOpen(true)}
          >
            Add custom MCP
          </Button>
        }
      />

      <Stack direction="row" spacing={1} sx={{ mb: 3, flexWrap: "wrap", gap: 1 }}>
        <Chip label="All" variant={filter === null ? "filled" : "outlined"} color={filter === null ? "primary" : "default"} onClick={() => setFilter(null)} />
        {categories.map((c) => (
          <Chip
            key={c}
            label={c}
            variant={filter === c ? "filled" : "outlined"}
            color={filter === c ? "primary" : "default"}
            onClick={() => setFilter(c)}
            sx={{ textTransform: "capitalize" }}
          />
        ))}
        <Box sx={{ flex: 1 }} />
        <Chip label="All statuses" variant={status === "all" ? "filled" : "outlined"} onClick={() => setStatus("all")} />
        <Chip label="Connected" variant={status === "connected" ? "filled" : "outlined"} onClick={() => setStatus("connected")} />
        <Chip label="Available" variant={status === "available" ? "filled" : "outlined"} onClick={() => setStatus("available")} />
      </Stack>

      <Box
        sx={{
          display: "grid",
          gap: 2,
          gridTemplateColumns: { xs: "1fr", sm: "repeat(2, 1fr)", md: "repeat(3, 1fr)" },
        }}
      >
        {isLoading && Array.from({ length: 6 }).map((_, i) => (
          <Skeleton key={i} variant="rounded" height={140} />
        ))}
        {!isLoading && items.map((c) => <ConnectorCard key={c.id} connector={c} onOpen={setOpenId} />)}
      </Box>

      <ConnectorDetailDrawer
        detail={detail ?? null}
        onClose={() => setOpenId(null)}
        onSetPolicy={setPolicy}
        onConnect={() => void 0}
        onDisconnect={() => void 0}
        onReconnect={() => void 0}
      />

      <AddCustomConnectorDialog
        open={customOpen}
        onClose={() => setCustomOpen(false)}
        onCreate={async (values) => {
          await fetch("/api/v1/connectors", {
            method: "POST",
            credentials: "include",
            headers: { "content-type": "application/json" },
            body: JSON.stringify(values),
          });
          await mutate();
        }}
      />
    </Box>
  );
};

export default ConnectorsPage;
