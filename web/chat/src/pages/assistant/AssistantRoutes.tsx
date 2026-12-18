import { useParams, useSearchParams } from "react-router";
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
import { useMe } from "hooks/useMe";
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
      icon={data.icon}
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
  if (data === undefined) return <Loading />;
  return (
    <AssistantKnowledge
      docs={data.docs}
      qa={data.qa}
      collections={data.collections}
      forQuestion={sp.get("for")}
      openQa={sp.get("mode") === "qa"}
      onClearFor={() => { setSp({}); }}
      onUpload={(fs) => void act(async () => { await Promise.all(fs.map((f) => api.uploadDoc(id, f))); },
        `${String(fs.length)} file${fs.length > 1 ? "s" : ""} uploading`)}
      onDeleteDoc={(did) => void act(() => api.deleteDoc(id, did), "Removed")}
      onMaskDoc={(did) => void act(() => api.maskDoc(id, did), "Personal data masked · document ready")}
      onSupersede={(did, on) => void act(() => api.setDocSuperseded(id, did, on))}
      onSaveQa={(qid, q, a) =>
        act(() => (qid === null ? api.addQa(id, { q, a }) : api.editQa(id, qid, { q, a })), "Curated answer saved to draft")}
      onDeleteQa={(qid) => void act(() => api.deleteQa(id, qid))}
      onToggleCollection={(cid, on) => void act(() => api.toggleCollection(id, cid, on))}
      onRequestCollection={(name, reason) =>
        act(() => api.requestCollection(id, { name, reason }), "Request sent to the knowledge owner and IT")}
    />
  );
};

export const AssistantToolsRoute = (): JSX.Element => {
  const { id, data, act } = useAssistant();
  if (data === undefined) return <Loading />;
  return (
    <AssistantTools
      tools={data.tools}
      onToggle={(key, on) => void act(() => api.toggleTool(id, key, on))}
      onRequestAccess={(key, body) => act(() => api.requestTool(id, key ?? "other", body), "Request sent to IT")}
    />
  );
};

export const AssistantTestsRoute = (): JSX.Element => {
  const { id, data, act } = useAssistant();
  if (data === undefined) return <Loading />;
  return (
    <AssistantTests
      tests={data.tests}
      onAdd={(question, goodAnswer) => act(() => api.addTest(id, { question, goodAnswer }))}
      onDelete={(tid) => void act(() => api.deleteTest(id, tid))}
      onRun={() => act(() => api.runTests(id), "Test run finished on the draft")}
    />
  );
};

export const AssistantAccessRoute = (): JSX.Element => {
  const { id, data, act } = useAssistant();
  if (data === undefined) return <Loading />;
  return (
    <AssistantAccess
      name={data.name}
      pilot={data.status === "pilot"}
      isOwner={data.ownedByMe === true}
      owner={data.owner}
      editors={data.editors}
      candidates={data.candidates}
      groups={data.groups}
      onAddEditor={(uid) => act(() => api.addEditor(id, uid), `${data.candidates.find((c) => c.id === uid)?.name ?? "They"} can now edit ${data.name}`)}
      onRemoveEditor={(uid) => act(() => api.removeEditor(id, uid), `${data.editors.find((c) => c.id === uid)?.name ?? "Editor"} removed as editor`)}
      onRequestAudience={(body) => act(() => api.requestMoreAccess(id, body), "Request sent to IT")}
      onHandOver={(uid) => act(() => api.handOver(id, uid), "Ownership request sent")}
    />
  );
};

export const AssistantHistoryRoute = (): JSX.Element => {
  const { id, data, act } = useAssistant();
  const { me } = useMe();
  if (data === undefined) return <Loading />;
  return (
    <AssistantHistory
      versions={data.versions}
      draftChanges={data.draftChanges}
      testCount={data.tests.length}
      meName={me?.user.name ?? data.ownerName}
      onCheck={() => api.releaseCheck(id)}
      onPublish={async () => {
        const out = await api.publishAssistant(id, "");
        await act(async () => {});
        return out.pendingApproval
          ? `Version ${String(out.liveVersion)} was sent to IT for approval.`
          : `Version ${String(out.liveVersion)} is live. People get it in their next chat.`;
      }}
      onRestore={(ver) => void act(() => api.restoreVersion(id, ver), `Draft created from v${String(ver)}`)}
    />
  );
};
