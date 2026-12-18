import { useParams } from "react-router";
import Skeleton from "@mui/material/Skeleton";
import { useSnackbar } from "notistack";
import useSWR, { useSWRConfig } from "swr";
import AgentOverview from "pages/agent/AgentOverview";
import AgentRuns from "pages/agent/AgentRuns";
import AgentSettings from "pages/agent/AgentSettings";
import { patchAgent, type AgentDetail, type RunSummary } from "services/api/agents";

const useAgent = (): { id: string; data: AgentDetail | undefined } => {
  const { id = "" } = useParams<{ id: string }>();
  const { data } = useSWR<AgentDetail>(id ? `/agents/${id}` : null);
  return { id, data };
};

export const AgentOverviewRoute = (): JSX.Element => {
  const { data } = useAgent();
  return data === undefined ? <Skeleton variant="rounded" height={260} /> : <AgentOverview agent={data} />;
};

export const AgentRunsRoute = (): JSX.Element => {
  const { id } = useAgent();
  const { data } = useSWR<{ items: RunSummary[] }>(id ? `/runs?agentId=${id}` : null, { refreshInterval: 2000 });
  return data === undefined ? <Skeleton variant="rounded" height={200} /> : <AgentRuns runs={data.items} />;
};

export const AgentSettingsRoute = (): JSX.Element => {
  const { id, data } = useAgent();
  const { enqueueSnackbar } = useSnackbar();
  const { mutate } = useSWRConfig();
  if (data === undefined) return <Skeleton variant="rounded" height={260} />;
  return (
    <AgentSettings
      key={`${String(data.level)}-${data.trigger}-${JSON.stringify(data.limits)}`}
      initial={{ level: data.level, trigger: data.trigger, limits: data.limits }}
      dept={data.dept}
      onSave={async (v) => {
        try {
          const r = await patchAgent(id, v);
          await mutate(`/agents/${id}`);
          void mutate("/agents");
          enqueueSnackbar(
            r.levelPendingApproval ? `Saved. Level ${String(v.level)} sent to IT for approval` : "Saved",
            { variant: "success" },
          );
        } catch {
          enqueueSnackbar("Could not save", { variant: "error" });
        }
      }}
    />
  );
};
