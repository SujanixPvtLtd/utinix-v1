import { useState } from "react";
import { NavLink, Outlet, useNavigate, useParams } from "react-router";
import Box from "@mui/material/Box";
import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";
import Button from "@mui/material/Button";
import { Icon } from "@iconify/react";
import { useSnackbar } from "notistack";
import useSWR, { useSWRConfig } from "swr";
import { paths } from "routes/paths";
import { AgentIcon } from "components/sections/agents/refUi";
import { Bdg, PageShell } from "components/sections/assistants/ui";
import AgentLevelChip from "components/sections/agents/AgentLevelChip";
import { runNow, testRun, type AgentDetail } from "services/api/agents";

const tabs = [
  { key: "overview", name: "Overview", to: paths.agentOverview },
  { key: "runs", name: "Runs", to: paths.agentRuns },
  { key: "settings", name: "Settings", to: paths.agentSettings },
] as const;

const AgentLayout = (): React.ReactElement => {
  const { id = "" } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { enqueueSnackbar } = useSnackbar();
  const { mutate: globalMutate } = useSWRConfig();
  const { data } = useSWR<AgentDetail>(id ? `/agents/${id}` : null);
  const { data: runs } = useSWR<{ items: unknown[] }>(id ? `/runs?agentId=${id}` : null);
  const [busy, setBusy] = useState(false);

  const go = async (fn: () => Promise<{ id: string }>, msg?: string): Promise<void> => {
    setBusy(true);
    try {
      const r = await fn();
      if (msg !== undefined) enqueueSnackbar(msg, { variant: "info" });
      void globalMutate("/runs");
      void navigate(paths.run(r.id));
    } catch {
      enqueueSnackbar("Could not start the run", { variant: "error" });
    } finally {
      setBusy(false);
    }
  };

  const runCount = runs?.items.length ?? 0;

  return (
    <PageShell>
      <Box sx={{ display: "flex", justifyContent: "space-between", alignItems: "flex-end", gap: 2, flexWrap: "wrap" }}>
        <Stack direction="row" spacing={1.75} sx={{ alignItems: "flex-start" }}>
          <AgentIcon size={52} />
          <Box>
            <Stack direction="row" spacing={0.75} sx={{ alignItems: "center", flexWrap: "wrap" }}>
              {data !== undefined && <AgentLevelChip level={data.level} />}
              {data !== undefined && (
                <Bdg tone={data.on ? "ok" : "neutral"}>{data.on ? "On" : data.status === "draft" ? "Draft" : "Paused"}</Bdg>
              )}
              {data !== undefined && <Bdg>{data.dept}</Bdg>}
            </Stack>
            <Typography component="h1" sx={{ fontSize: 30, fontWeight: 700, lineHeight: 1.25, mt: 0.75 }}>
              {data?.name ?? "Agent"}
            </Typography>
            {data !== undefined && (
              <Typography sx={{ mt: 0.75, color: "text.secondary", fontSize: 14, display: "flex", alignItems: "center", gap: 0.5 }}>
                <Icon icon="material-symbols:schedule-outline-rounded" width={14} /> {data.trigger}
              </Typography>
            )}
          </Box>
        </Stack>
        <Stack direction="row" spacing={1} sx={{ flexWrap: "wrap", gap: 1 }}>
          <Button
            variant="outlined"
            disabled={busy}
            startIcon={<Icon icon="material-symbols:play-arrow-outline-rounded" width={16} />}
            onClick={() => void go(() => testRun(id), "Test run on sample data, nothing is changed")}
          >
            Test on sample data
          </Button>
          <Button
            variant="contained"
            disabled={busy || data?.status === "draft"}
            title={data?.status === "draft" ? "Run a test first" : undefined}
            startIcon={<Icon icon="material-symbols:play-arrow-outline-rounded" width={16} />}
            onClick={() => void go(() => runNow(id))}
          >
            Run now
          </Button>
        </Stack>
      </Box>

      <Stack
        component="nav"
        aria-label="Agent sections"
        direction="row"
        sx={{ gap: "24px", borderBottom: "1px solid var(--color-line)", overflowX: "auto" }}
      >
        {tabs.map((t) => (
          <Box
            key={t.key}
            component={NavLink}
            to={t.to(id)}
            sx={{
              pb: "12px",
              fontSize: 15,
              color: "text.secondary",
              borderBottom: "2px solid transparent",
              textDecoration: "none",
              whiteSpace: "nowrap",
              display: "inline-flex",
              alignItems: "center",
              gap: 0.75,
              "&.active": { color: "primary.main", fontWeight: 600, borderBottomColor: "primary.main" },
            }}
          >
            {t.name}
            {t.key === "runs" && <Bdg>{runCount}</Bdg>}
          </Box>
        ))}
      </Stack>

      <Outlet />
    </PageShell>
  );
};

export default AgentLayout;
