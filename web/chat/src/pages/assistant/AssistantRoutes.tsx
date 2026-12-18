import { useParams, useSearchParams } from "react-router";
import IconButton from "@mui/material/IconButton";
import { Icon } from "@iconify/react";
import { Callout } from "components/sections/assistants/ui";
import Box from "@mui/material/Box";
import Skeleton from "@mui/material/Skeleton";
import { useSnackbar } from "notistack";
import useSWR, { type KeyedMutator } from "swr";
import AssistantOverview from "pages/assistant/AssistantOverview";
import AssistantSetup from "pages/assistant/AssistantSetup";
import AssistantKnowledge from "pages/assistant/AssistantKnowledge";
import AssistantTools from "pages/assistant/AssistantTools";
import AssistantTests from "pages/assistant/AssistantTests";
import AssistantAccess from "pages/assistant/AssistantAccess";
import AssistantHistory from "pages/assistant/AssistantHistory";
import * as api from "services/api/assistants";
import type { AssistantDetail } from "services/api/assistants";

interface Loaded {
  id: string;
  data: AssistantDetail | undefined;
  mutate: KeyedMutator<AssistantDetail>;
  /** runs an action, refreshes the assistant and reports failures */
  act: (fn: () => Promise<void>, ok?: string) => Promise<void>;
}

const useAssistant = (refreshWhile?: (d: AssistantDetail) => boolean): Loaded => {
  const { id = "" } = useParams<{ id: string }>();
  const { enqueueSnackbar } = useSnackbar();
  const { data, mutate } = useSWR<AssistantDetail>(id ? `/assistants/${id}` : null, {
    refreshInterval: (d) => (d !== undefined && refreshWhile?.(d) === true ? 1200 : 0),
  });
  const act = async (fn: () => Promise<void>, ok?: string): Promise<void> => {
    try {
      await fn();
      await mutate();
      if (ok !== undefined) enqueueSnackbar(ok, { variant: "success" });
    } catch {
      enqueueSnackbar("That did not work. Please try again.", { variant: "error" });
    }
  };
  return { id, data, mutate, act };
};

const Loading = (): JSX.Element => (
  <Box>
    <Skeleton variant="rounded" height={120} sx={{ mb: 2 }} />
    <Skeleton variant="rounded" height={260} />
  </Box>
);

export const AssistantOverviewRoute = (): JSX.Element => {
  const { data } = useAssistant();
  if (data === undefined) return <Loading />;
  return (
    <AssistantOverview
      kpis={data.kpis}
      gaps={data.gaps}
      feedback={data.feedback}
      knowledge={data.knowledgeStats}
      assistantId={data.id}
      recentChanges={data.recentChanges}
    />
  );
};

export const AssistantSetupRoute = (): JSX.Element => {
  const { id, data, act } = useAssistant();
  if (data === undefined) return <Loading />;
  return (
    <AssistantSetup
      key={`${id}-${data.instructions}-${data.name}-${data.welcome}-${data.starters.join("|")}-${data.length}-${data.languages.join(",")}`}
      initial={{
        name: data.name,
        desc: data.desc,
        instructions: data.instructions,
        welcome: data.welcome,
        starters: data.starters,
        length: data.length,
        languages: data.languages,
      }}
      onSave={(v) => act(() => api.saveSetup(id, v), "Saved to draft")}
    />
  );
};

export const AssistantKnowledgeRoute = (): JSX.Element => {
  const { id, data, act } = useAssistant((d) =>
    d.docs.some((x) => ["uploading", "reading", "checkingPii", "indexing"].includes(x.stage)),
  );
  const [sp, setSp] = useSearchParams();
  const forQ = sp.get("for");
  if (data === undefined) return <Loading />;
  return (
    <>
    {forQ !== null && (
      <Callout
        icon="material-symbols:search-rounded"
        action={
          <IconButton aria-label="Dismiss" size="small" onClick={() => { setSp({}); }}>
            <Icon icon="material-symbols:close-rounded" width={16} />
          </IconButton>
        }
      >
        Adding knowledge to answer: <b>“{forQ}”</b>
      </Callout>
    )}
    <AssistantKnowledge
      docs={data.docs}
      qa={data.qa}
      collections={data.collections}
      canEdit={data.canEdit}
      onUpload={(f) => void act(() => api.uploadDoc(id, f), `${f.name} is uploading`)}
      onDeleteDoc={(did) => void act(() => api.deleteDoc(id, did), "Document removed")}
      onMaskDoc={(did) => void act(() => api.maskDoc(id, did), "Personal data masked, re-checking")}
      onAddQa={(q, a) => act(() => api.addQa(id, { q, a }), "Curated answer added")}
      onToggleCollection={(cid, on) => void act(() => api.toggleCollection(id, cid, on))}
    />
    </>
  );
};

export const AssistantToolsRoute = (): JSX.Element => {
  const { id, data, act } = useAssistant();
  if (data === undefined) return <Loading />;
  return (
    <AssistantTools
      tools={data.tools}
      onToggle={(key, on) => void act(() => api.toggleTool(id, key, on))}
      onRequestAccess={(key) => void act(() => api.requestTool(id, key), "Request sent to IT")}
    />
  );
};

export const AssistantTestsRoute = (): JSX.Element => {
  const { id, data, act } = useAssistant();
  if (data === undefined) return <Loading />;
  return (
    <AssistantTests
      tests={data.tests}
      passPct={data.passPct}
      threshold={data.threshold}
      onAdd={(question, goodAnswer) => act(() => api.addTest(id, { question, goodAnswer }), "Test added")}
      onDelete={(tid) => void act(() => api.deleteTest(id, tid))}
      onRun={() => act(() => api.runTests(id), "Tests finished")}
    />
  );
};

export const AssistantAccessRoute = (): JSX.Element => {
  const { id, data, act } = useAssistant();
  if (data === undefined) return <Loading />;
  return (
    <AssistantAccess
      owner={data.owner}
      editors={data.editors}
      candidates={data.candidates}
      groups={data.groups}
      onAddEditor={(uid) => act(() => api.addEditor(id, uid), "Editor added")}
      onRemoveEditor={(uid) => act(() => api.removeEditor(id, uid))}
      onEditGroups={() => void act(() => api.requestMoreAccess(id), "Request sent to IT")}
    />
  );
};

export const AssistantHistoryRoute = (): JSX.Element => {
  const { id, data, act } = useAssistant();
  const { enqueueSnackbar } = useSnackbar();
  if (data === undefined) return <Loading />;
  return (
    <AssistantHistory
      versions={data.versions}
      hasDraft={data.draftChanges.length > 0}
      onCheck={() => api.releaseCheck(id)}
      onPublish={async (comment) => {
        const out = await api.publishAssistant(id, comment);
        enqueueSnackbar(
          out.pendingApproval
            ? `Version ${String(out.liveVersion)} sent to admins for approval`
            : `Version ${String(out.liveVersion)} is live`,
          { variant: "success" },
        );
        await act(async () => {});
      }}
      onRestore={(ver) => void act(() => api.restoreVersion(id, ver), `Draft created from v${String(ver)}`)}
    />
  );
};
