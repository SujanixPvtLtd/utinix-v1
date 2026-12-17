import { useState, type ElementType } from "react";
import { NavLink, Outlet, useNavigate, useParams } from "react-router";
import Box from "@mui/material/Box";
import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";
import Button from "@mui/material/Button";
import { Icon } from "@iconify/react";
import { useSnackbar } from "notistack";
import useSWR, { useSWRConfig } from "swr";
import { paths } from "routes/paths";
import StatusChip from "components/common/StatusChip";
import AgentLevelChip from "components/sections/agents/AgentLevelChip";
import { pauseAgent, resumeAgent, runNow, testRun, type AgentDetail } from "services/api/agents";

const NavLinkEl = NavLink as unknown as ElementType;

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
  const { data, mutate } = useSWR<AgentDetail>(id ? `/agents/${id}` : null);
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

  const toggle = async (): Promise<void> => {
    if (data === undefined) return;
    try {
      if (data.on) await pauseAgent(id);
      else await resumeAgent(id);
      await mutate();
      void globalMutate("/agents");
      enqueueSnackbar(data.on ? `${data.name} paused` : `${data.name} turned on`, { variant: "success" });
    } catch {
      enqueueSnackbar("That did not work", { variant: "error" });
    }
  };

  return (
    <Box sx={{ px: { xs: 2, md: 4 }, py: 3, maxWidth: 1280, mx: "auto", width: "100%" }}>
      <Button
        component={NavLinkEl}
        to={paths.agents()}
        size="small"
        startIcon={<Icon icon="material-symbols:arrow-back-rounded" width={16} />}
        sx={{ textTransform: "none", color: "text.secondary", mb: 1 }}
      >
        Agents
      </Button>
      <Stack
        direction={{ xs: "column", md: "row" }}
        spacing={2}
        sx={{ alignItems: { md: "flex-start" }, justifyContent: "space-between", mb: 2 }}
      >
        <Box>
          <Stack direction="row" spacing={1} sx={{ alignItems: "center", mb: 0.5 }}>
            {data !== undefined && <AgentLevelChip level={data.level} />}
            {data !== undefined && (
              <StatusChip
                tone={data.status === "active" ? "ok" : data.status === "draft" ? "draft" : "warn"}
                label={data.status === "active" ? "On" : data.status === "draft" ? "Draft" : "Paused"}
              />
            )}
            {data !== undefined && <StatusChip tone="neutral" label={data.dept} />}
          </Stack>
          <Typography variant="h4" sx={{ fontWeight: 700 }}>
            {data?.name ?? "Agent"}
          </Typography>
          {data !== undefined && <Typography sx={{ color: "text.secondary" }}>{data.trigger}</Typography>}
        </Box>
        <Stack direction="row" spacing={1} sx={{ flexWrap: "wrap", gap: 1 }}>
          {data !== undefined && data.status !== "draft" && (
            <Button variant="outlined" onClick={() => void toggle()}>
              {data.on ? "Pause" : "Resume"}
            </Button>
          )}
          <Button variant="outlined" disabled={busy} onClick={() => void go(() => testRun(id), "Test run on sample data, nothing is changed")}>
            Test on sample data
          </Button>
          <Button variant="contained" disabled={busy || data?.status === "draft"} onClick={() => void go(() => runNow(id))}>
            Run now
          </Button>
        </Stack>
      </Stack>

      <Stack
        direction="row"
        spacing={3}
        sx={{ borderBottom: "1px solid", borderColor: "divider", overflowX: "auto" }}
      >
        {tabs.map((t) => (
          <Box
            key={t.key}
            component={NavLink}
            to={t.to(id)}
            sx={{
              pb: 1.5,
              fontSize: 15,
              color: "text.secondary",
              borderBottom: "2px solid transparent",
              textDecoration: "none",
              whiteSpace: "nowrap",
              "&.active": {
                color: "primary.main",
                fontWeight: 600,
                borderBottomColor: "primary.main",
              },
            }}
          >
            {t.name}
          </Box>
        ))}
      </Stack>

      <Box sx={{ pt: 3 }}>
        <Outlet />
      </Box>
    </Box>
  );
};

export default AgentLayout;
