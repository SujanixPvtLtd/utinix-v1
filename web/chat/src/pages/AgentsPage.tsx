import { Link as RouterLink, useNavigate, useParams } from "react-router";
import useSWR, { useSWRConfig } from "swr";
import { useSnackbar } from "notistack";
import { Icon } from "@iconify/react";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Skeleton from "@mui/material/Skeleton";
import Stack from "@mui/material/Stack";
import Switch from "@mui/material/Switch";
import Typography from "@mui/material/Typography";
import type { AgentCardData } from "components/sections/agents/AgentCard";
import AgentLevelChip from "components/sections/agents/AgentLevelChip";
import { AgentIcon, Bar, RunPill, tableSx } from "components/sections/agents/refUi";
import { Callout, Kpi, KpiRow, PageShell, PHead, RefCard, IconBox } from "components/sections/assistants/ui";
import { paths } from "routes/paths";
import {
  createAgent,
  pauseAgent,
  resumeAgent,
  type AgentSummary,
  type AgentTemplate,
  type RunSummary,
} from "services/api/agents";

const grid3 = { display: "grid", gap: "16px", gridTemplateColumns: { xs: "1fr", sm: "repeat(2, minmax(0, 1fr))", md: "repeat(3, minmax(0, 1fr))" } };

type View = "mine" | "gallery" | "runs";

const H2 = ({ children }: { children: string }): JSX.Element => (
  <Typography component="h2" sx={{ fontSize: 18, fontWeight: 700, m: 0 }}>
    {children}
  </Typography>
);

const AgentsPage = (): JSX.Element => {
  const { view: param } = useParams<{ view?: string }>();
  const view: View = param === "gallery" || param === "templates" ? "gallery" : param === "runs" ? "runs" : "mine";
  const navigate = useNavigate();
  const { enqueueSnackbar } = useSnackbar();
  const { mutate } = useSWRConfig();
  const { data: agentsData, isLoading } = useSWR<{ items: AgentCardData[] }>("/agents");
  const { data: summary } = useSWR<AgentSummary>(view === "mine" ? "/agents/summary" : null);
  const { data: tplData } = useSWR<{ items: AgentTemplate[] }>(view === "gallery" ? "/agents/templates" : null);
  const { data: runsData } = useSWR<{ items: RunSummary[] }>("/runs", { refreshInterval: view === "runs" || view === "mine" ? 2000 : 0 });

  const agents = agentsData?.items ?? [];
  const runs = runsData?.items ?? [];
  const waiting = runs.filter((r) => r.status === "waitingForYou");
  const live = runs.filter((r) => r.status === "running");

  const pickTemplate = async (t: AgentTemplate): Promise<void> => {
    try {
      const a = await createAgent({ templateId: t.id });
      enqueueSnackbar("Added as a draft. Test it on sample data first.", { variant: "success" });
      void navigate(paths.agent(a.id));
    } catch {
      enqueueSnackbar("Could not add the agent", { variant: "error" });
    }
  };

  const toggle = async (a: AgentCardData): Promise<void> => {
    try {
      if (a.on) await pauseAgent(a.id);
      else await resumeAgent(a.id);
      await mutate("/agents");
      enqueueSnackbar(`${a.name}${a.on ? " paused" : " turned on"}`, { variant: "success" });
    } catch {
      enqueueSnackbar("That did not work", { variant: "error" });
    }
  };

  if (view === "gallery") {
    return (
      <PageShell>
        <PHead
          title="Ready-made agents"
          description="Start from one of these. It becomes yours to change, and is tested on sample data before it runs on real records."
        >
          <Button variant="contained" component={RouterLink} to={paths.agentNew} startIcon={<Icon icon="material-symbols:add-rounded" width={18} />}>
            Describe your own
          </Button>
        </PHead>
        <Box sx={grid3}>
          {(tplData?.items ?? []).map((t) => (
            <RefCard key={t.id}>
              <Stack direction="row" sx={{ alignItems: "center" }}>
                <IconBox icon={t.icon} tone="sec" />
                <Box sx={{ flex: 1 }} />
                <AgentLevelChip level={t.level} />
              </Stack>
              <Typography sx={{ fontSize: 16, fontWeight: 700 }}>{t.name}</Typography>
              <Typography sx={{ fontSize: 12, color: "text.secondary" }}>{t.dept}</Typography>
              <Typography sx={{ fontSize: 13, color: "text.secondary" }}>{t.desc}</Typography>
              <Box sx={{ mt: "auto" }}>
                <Button size="small" variant="contained" sx={{ height: 32, px: "10px", fontSize: 13, borderRadius: "8px" }} onClick={() => void pickTemplate(t)}>
                  Use this agent
                </Button>
              </Box>
            </RefCard>
          ))}
        </Box>
      </PageShell>
    );
  }

  if (view === "runs") {
    return (
      <PageShell>
        <PHead title="Runs" description="Every time one of your agents ran, what it did and what it is waiting for." />
        <Box sx={tableSx}>
          <table>
            <thead>
              <tr>
                {[["Agent", "28%"], ["Started", "16%"], ["By", "14%"], ["Progress", "16%"], ["Cost", "14%"], ["Status", "12%"]].map(([h, w]) => (
                  <th key={h} scope="col" style={{ width: w }}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {runs.map((r) => (
                <tr key={r.id} className="click" onClick={() => void navigate(paths.run(r.id))}>
                  <th scope="row">
                    <b>{r.agentName}</b>
                    <Box component="span" sx={{ display: "block", fontSize: 12, color: "text.secondary", fontWeight: 400 }}>
                      {r.id.toUpperCase()}{r.test ? " · test run" : ""}
                    </Box>
                  </th>
                  <td style={{ fontSize: 13 }}>{r.startedAt}</td>
                  <td style={{ fontSize: 13 }}>{r.by}</td>
                  <td>
                    <Stack direction="row" spacing={1} sx={{ alignItems: "center", fontSize: 13 }}>
                      <Bar pct={r.total === 0 ? 0 : (r.done / r.total) * 100} />
                      <span>{r.done}/{r.total}</span>
                    </Stack>
                  </td>
                  <td style={{ fontSize: 13 }}>₹ {r.costINR}</td>
                  <td><RunPill status={r.status} /></td>
                </tr>
              ))}
              {runs.length === 0 && (
                <tr>
                  <td colSpan={6} style={{ textAlign: "center", color: "var(--color-text2)", padding: 32 }}>No runs yet.</td>
                </tr>
              )}
            </tbody>
          </table>
        </Box>
      </PageShell>
    );
  }

  return (
    <PageShell>
      <PHead
        title="Agents"
        description="Agents finish whole jobs: they plan the steps, use your systems as you, and stop for your approval before changing anything."
      >
        <Button variant="outlined" component={RouterLink} to={paths.agents("gallery")} startIcon={<Icon icon="material-symbols:grid-view-outline-rounded" width={16} />}>
          Ready-made
        </Button>
        <Button variant="contained" component={RouterLink} to={paths.agentNew} startIcon={<Icon icon="material-symbols:add-rounded" width={18} />}>
          New agent
        </Button>
      </PHead>

      <KpiRow min={190}>
        <Kpi icon="material-symbols:smart-toy-outline-rounded" tone="sec" value={summary?.activeAgents ?? agents.filter((a) => a.on).length} label="Active agents" />
        <Kpi icon="material-symbols:monitor-heart-outline-rounded" tone="pri" value={summary?.runsThisWeek ?? "-"} label="Runs this week" />
        <Kpi icon="material-symbols:schedule-outline-rounded" tone="warn" value={waiting.length} label="Waiting for you" />
        <Kpi icon="material-symbols:auto-awesome-outline-rounded" tone="ok" value={summary?.savedThisMonth ?? "-"} label="Saved this month" />
      </KpiRow>

      {waiting.length > 0 && (
        <Stack component="section" spacing={1.25}>
          <H2>Needs you</H2>
          {waiting.map((r) => (
            <RefCard key={r.id} sx={{ flexDirection: "row", alignItems: "center", flexWrap: "wrap", gap: "14px", border: "1.5px solid var(--color-warn-t)" }}>
              <AgentIcon />
              <Box sx={{ flex: 1, minWidth: 240 }}>
                <Typography sx={{ fontWeight: 700, fontSize: 14 }}>{r.agentName}</Typography>
                <Typography sx={{ fontSize: 13, color: "text.secondary" }}>
                  Waiting to: {r.currentStep ?? "continue"} · started {r.startedAt}
                </Typography>
              </Box>
              <Button variant="contained" component={RouterLink} to={paths.run(r.id)}>Review and approve</Button>
            </RefCard>
          ))}
        </Stack>
      )}

      {live.length > 0 && (
        <Stack component="section" spacing={1.25}>
          <H2>Running now</H2>
          {live.map((r) => (
            <RefCard
              key={r.id}
              component={RouterLink}
              to={paths.run(r.id)}
              sx={{ flexDirection: "row", alignItems: "center", flexWrap: "wrap", gap: "14px", color: "text.primary", textDecoration: "none" }}
            >
              <AgentIcon />
              <Box sx={{ flex: 1, minWidth: 240 }}>
                <Typography sx={{ fontWeight: 700, fontSize: 14 }}>{r.agentName}</Typography>
                <Typography sx={{ fontSize: 13, color: "text.secondary", display: "flex", alignItems: "center", gap: 0.75 }}>
                  <Icon icon="svg-spinners:ring-resize" width={10} />
                  {r.currentStep ?? "Finishing"}
                </Typography>
              </Box>
              <Stack direction="row" spacing={1} sx={{ width: 200, alignItems: "center", fontSize: 13 }}>
                <Bar pct={r.total === 0 ? 0 : (r.done / r.total) * 100} />
                <span>{r.done}/{r.total}</span>
              </Stack>
            </RefCard>
          ))}
        </Stack>
      )}

      <Stack component="section" spacing={1.25}>
        <H2>Your agents</H2>
        {isLoading ? (
          <Skeleton variant="rounded" height={200} />
        ) : (
          <Box sx={tableSx}>
            <table>
              <thead>
                <tr>
                  {[["Agent", "30%"], ["Autonomy", "20%"], ["Runs", "20%"], ["Last run", "18%"], ["On", "12%"]].map(([h, w]) => (
                    <th key={h} scope="col" style={{ width: w }}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {agents.map((a) => {
                  const last = runs.find((r) => r.agentId === a.id);
                  return (
                    <tr key={a.id} className="click" onClick={() => void navigate(paths.agent(a.id))}>
                      <th scope="row">
                        <b>{a.name}</b>
                        <Box component="span" sx={{ display: "block", fontSize: 12, color: "text.secondary", fontWeight: 400 }}>
                          {a.dept}{a.status === "draft" ? " · draft" : ""}
                        </Box>
                      </th>
                      <td><AgentLevelChip level={a.level} /></td>
                      <td style={{ fontSize: 13 }}>{a.trigger}</td>
                      <td>{last ? <RunPill status={last.status} /> : <Box component="span" sx={{ fontSize: 12, color: "text.secondary" }}>Never run</Box>}</td>
                      <td onClick={(e) => { e.stopPropagation(); }}>
                        <Switch checked={a.on} onChange={() => void toggle(a)} slotProps={{ input: { "aria-label": `${a.name} on` } }} />
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </Box>
        )}
      </Stack>

      <Callout icon="material-symbols:shield-outline-rounded">
        <b>How agents stay safe.</b> Each agent runs as you, with your permissions, and can use only the tools IT allows. Every change
        waits for approval unless IT has moved the agent to a higher level. Limits on steps, time and cost stop a run that goes too
        far, and every step is recorded.
      </Callout>
    </PageShell>
  );
};

export default AgentsPage;
