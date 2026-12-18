import { useMemo, useState } from "react";
import { useNavigate, useParams } from "react-router";
import useSWR from "swr";
import { useSnackbar } from "notistack";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Skeleton from "@mui/material/Skeleton";
import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";
import { Icon } from "@iconify/react";
import PageHeader from "components/common/PageHeader";
import ConnectorCard, {
  categoryLabel,
  type ConnectorCardData,
} from "components/sections/connectors/ConnectorCard";
import ConnectorDetailDrawer, {
  type ConnectorDetail,
  type ToolPolicy,
} from "components/sections/connectors/ConnectorDetailDrawer";
import ConnectorConfirmDialog, {
  type ConfirmMode,
} from "components/sections/connectors/ConnectorConfirmDialog";
import AddCustomConnectorDialog from "components/sections/connectors/AddCustomConnectorDialog";
import { axiosInstance } from "services/axios/client";

type Category = ConnectorCardData["category"];
const categories = Object.keys(categoryLabel) as Category[];
/** Route segment to category: accepts the slug ("work-tracking") or the label ("Work tracking"). */
const toCategory = (v: string | undefined): Category | null =>
  categories.find((c) => c === v || categoryLabel[c].toLowerCase() === (v ?? "").toLowerCase()) ?? null;

const ConnectorsPage = (): JSX.Element => {
  const { category } = useParams<{ category?: string }>();
  const nav = useNavigate();
  const { enqueueSnackbar } = useSnackbar();
  const [query, setQuery] = useState("");
  const [pickedId, setOpenId] = useState<string | null>(null);
  const [customOpen, setCustomOpen] = useState(false);
  const [confirm, setConfirm] = useState<ConfirmMode | null>(null);

  // /connectors/<id> (links from search and banners) opens that connector's drawer.
  const filter = toCategory(category);
  const onlyConnected = category === "connected";
  const routeId = category === undefined || filter !== null || onlyConnected ? null : category;
  const openId = pickedId ?? routeId;

  const { data, isLoading, mutate } = useSWR<{ items: ConnectorCardData[] }>("/connectors");
  const { data: detail, mutate: mutateDetail } = useSWR<ConnectorDetail>(
    openId === null ? null : `/connectors/${openId}`,
  );

  const items = useMemo(() => {
    const q = query.trim().toLowerCase();
    return (data?.items ?? []).filter(
      (c) =>
        (filter === null || c.category === filter) &&
        (!onlyConnected || c.status === "connected") &&
        (q === "" || `${c.name} ${c.desc}`.toLowerCase().includes(q)),
    );
  }, [data, filter, onlyConnected, query]);

  const refresh = async (): Promise<void> => {
    await Promise.all([mutate(), mutateDetail()]);
  };

  const setPolicy = async (tool: string, policy: ToolPolicy): Promise<void> => {
    if (openId === null) return;
    try {
      await axiosInstance.patch(`/connectors/${openId}/tools/${tool}`, { policy });
      await refresh();
      enqueueSnackbar("Permission updated", { variant: "success" });
    } catch (e: unknown) {
      enqueueSnackbar(e instanceof Error ? e.message : "Could not update permission", { variant: "error" });
    }
  };

  const doConfirm = async (mode: ConfirmMode): Promise<void> => {
    if (openId === null) return;
    await axiosInstance.post(`/connectors/${openId}:${mode}`);
    await refresh();
    if (mode === "disconnect") {
      setOpenId(null);
      enqueueSnackbar("Disconnected", { variant: "success" });
    }
  };

  const goCategory = (c: string | null): void => {
    void nav(c === null ? "/connectors" : `/connectors/${c}`);
  };

  return (
    <Box sx={{ px: { xs: 2.5, md: 5 }, py: { xs: 3, md: 4 }, maxWidth: 1280, mx: "auto" }}>
      <PageHeader
        title="Connectors"
        description="Let Utinix AI read from your organisation’s systems – always with your own permissions."
        actions={
          <Button
            variant="contained"
            startIcon={<Icon icon="material-symbols:add-rounded" width={18} />}
            onClick={() => { setCustomOpen(true); }}
          >
            Add custom connector
          </Button>
        }
      />

      <Stack
        direction="row"
        sx={{ gap: 1.25, p: "12px 14px", borderRadius: "12px", bgcolor: "var(--color-secondary-l)", color: "var(--color-secondary-t)", fontSize: 14, lineHeight: 1.5, mb: 3 }}
      >
        <Box sx={{ display: "flex", pt: "2px" }}><Icon icon="material-symbols:shield-outline-rounded" width={16} /></Box>
        <div>
          Your administrator decides which connectors are available and whether write actions are allowed. Every tool call is logged.
        </div>
      </Stack>

      <Box
        component="label"
        sx={{
          display: "flex", alignItems: "center", gap: 1, height: 40, px: 1.75, mb: 3, maxWidth: 420, minWidth: 240, borderRadius: "20px",
          bgcolor: "var(--color-bg3)", color: "var(--color-text2)",
        }}
      >
        <Icon icon="material-symbols:search-rounded" width={16} />
        <Box
          component="input"
          placeholder="Search connectors"
          aria-label="Search connectors"
          value={query}
          onChange={(e: React.ChangeEvent<HTMLInputElement>) => { setQuery(e.target.value); }}
          sx={{ border: 0, bgcolor: "transparent", outline: "none", width: "100%", fontSize: 14, fontFamily: "inherit", color: "var(--color-text)" }}
        />
      </Box>

      <Box
        sx={{
          display: "grid",
          gap: 2,
          gridTemplateColumns: { xs: "1fr", sm: "repeat(2, 1fr)", md: "repeat(3, 1fr)" },
        }}
      >
        {isLoading && Array.from({ length: 6 }).map((_, i) => (
          <Skeleton key={i} variant="rounded" height={160} />
        ))}
        {!isLoading && items.map((c) => <ConnectorCard key={c.id} connector={c} onOpen={setOpenId} />)}
      </Box>
      {!isLoading && items.length === 0 && (
        <Typography sx={{ color: "var(--color-text2)", textAlign: "center", py: 6, px: 2.5 }}>No connectors match.</Typography>
      )}

      <ConnectorDetailDrawer
        detail={detail ?? null}
        onClose={() => {
          setOpenId(null);
          if (routeId !== null) goCategory(null);
        }}
        onSetPolicy={(tool, policy) => void setPolicy(tool, policy)}
        onConnect={() => { setConfirm("connect"); }}
        onDisconnect={() => { setConfirm("disconnect"); }}
        onReconnect={() => { setConfirm("connect"); }}
      />

      <ConnectorConfirmDialog
        mode={confirm}
        name={detail?.name ?? ""}
        capabilities={(detail?.tools ?? []).filter((t) => t.policy !== "blockedByAdmin").map((t) => t.desc)}
        onClose={() => { setConfirm(null); }}
        onConfirm={doConfirm}
      />

      <AddCustomConnectorDialog
        open={customOpen}
        onClose={() => { setCustomOpen(false); }}
        onCreate={async (values) => {
          await axiosInstance.post("/connectors", values);
          await mutate();
          enqueueSnackbar("Custom connector added", { variant: "success" });
          goCategory("custom-mcp");
        }}
      />
    </Box>
  );
};

export default ConnectorsPage;
