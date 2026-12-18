import { useState, type ElementType } from "react";
import { NavLink, Outlet, useNavigate, useParams } from "react-router";
import Alert from "@mui/material/Alert";
import Box from "@mui/material/Box";
import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";
import Button from "@mui/material/Button";
import { Icon } from "@iconify/react";
import { useSnackbar } from "notistack";
import useSWR from "swr";
import { paths } from "routes/paths";
import AssistantDrawer from "components/sections/assistants/AssistantDrawer";
import { Bdg, Callout, IconBox, PageShell, RefCard, SmBtn } from "components/sections/assistants/ui";
import SuggestDialog from "components/sections/assistants/SuggestDialog";
import { discardAssistantDraft, type AssistantDetail } from "services/api/assistants";
import { useChat } from "providers/ChatProvider";

const NavLinkEl = NavLink as unknown as ElementType;

const tabs = [
  { key: "overview", name: "Overview", to: paths.assistantOverview },
  { key: "setup", name: "Setup", to: paths.assistantSetup },
  { key: "knowledge", name: "Knowledge", to: paths.assistantKnowledge },
  { key: "tools", name: "Tools", to: paths.assistantTools },
  { key: "tests", name: "Tests", to: paths.assistantTests },
  { key: "access", name: "Access", to: paths.assistantAccess },
  { key: "history", name: "History", to: paths.assistantHistory },
] as const;

const label: Record<string, string> = {
  live: "Live",
  pilot: "Pilot",
  private: "Private",
  pendingApproval: "Pending approval",
};

const AssistantLayout = (): React.ReactElement => {
  const { id = "" } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { enqueueSnackbar } = useSnackbar();
  const { setAssistant } = useChat();
  const { data, error, mutate } = useSWR<AssistantDetail, Error>(id ? `/assistants/${id}` : null);
  const [viewing, setViewing] = useState(false);
  const [suggesting, setSuggesting] = useState(false);

  const tryIt = (): void => {
    setAssistant(id);
    void navigate("/");
  };

  const discard = async (): Promise<void> => {
    try {
      await discardAssistantDraft(id);
      await mutate();
      enqueueSnackbar("Draft discarded", { variant: "success" });
    } catch {
      enqueueSnackbar("Could not discard the draft", { variant: "error" });
    }
  };

  const draftCount = data?.draftChanges.length ?? 0;

  if (error !== undefined) {
    return (
      <PageShell>
        <Alert severity="error">This assistant could not be loaded.</Alert>
      </PageShell>
    );
  }

  if (data !== undefined && !data.canEdit) {
    return (
      <PageShell>
        <RefCard outlined={false} sx={{ alignItems: "center", textAlign: "center", p: "48px 20px", gap: "10px", color: "text.secondary" }}>
          <Icon icon="material-symbols:lock-outline" width={24} />
          <Typography component="h2" sx={{ fontSize: 20, fontWeight: 700, color: "text.primary" }}>
            Only the owner can change this assistant
          </Typography>
          <Typography sx={{ m: 0 }}>
            {data.name} is owned by {data.ownerName}. You can suggest a change and they'll be notified.
          </Typography>
          <Stack direction="row" spacing={1}>
            <Button variant="outlined" onClick={() => { setViewing(true); }}>View details</Button>
            <Button variant="contained" onClick={() => { setSuggesting(true); }}>Suggest a change</Button>
          </Stack>
        </RefCard>
        <AssistantDrawer
          id={viewing ? id : null}
          onClose={() => { setViewing(false); }}
          onChat={(aid) => { setAssistant(aid); void navigate("/"); }}
          onSuggest={() => { setViewing(false); setSuggesting(true); }}
        />
        <SuggestDialog target={suggesting ? data : null} onClose={() => { setSuggesting(false); }} />
      </PageShell>
    );
  }

  return (
    <PageShell>
      <Box sx={{ display: "flex", justifyContent: "space-between", alignItems: "flex-end", gap: 2, flexWrap: "wrap" }}>
        <Stack direction="row" spacing={1.75} sx={{ alignItems: "flex-start" }}>
          {data !== undefined && <IconBox icon={data.icon} size={52} tone={data.staffBuilt === true ? "sec" : "pri"} />}
          <Box>
            <Stack direction="row" spacing={0.75} sx={{ alignItems: "center", flexWrap: "wrap" }}>
              {data !== undefined && (
                <Bdg tone={data.status === "live" ? "ok" : data.status === "private" ? "neutral" : "warn"}>
                  {label[data.status] ?? data.status}
                </Bdg>
              )}
              {data?.dept !== undefined && <Bdg>{data.dept}</Bdg>}
              {data?.canEdit === true && (
                <Bdg tone="pri" icon="material-symbols:key-outline-rounded">
                  You are the {data.ownedByMe === true ? "owner" : "editor"}
                </Bdg>
              )}
            </Stack>
            <Typography component="h1" sx={{ fontSize: 30, fontWeight: 700, lineHeight: 1.25, mt: 0.75 }}>
              {data?.name ?? "Assistant"}
            </Typography>
            {data !== undefined && <Typography sx={{ mt: 0.75, color: "text.secondary", fontSize: 14 }}>{data.desc}</Typography>}
          </Box>
        </Stack>
        <Stack direction="row" spacing={1}>
          <Button variant="outlined" startIcon={<Icon icon="material-symbols:chat-bubble-outline-rounded" width={16} />} onClick={tryIt}>
            Try it
          </Button>
          <Button
            variant="contained"
            disabled={draftCount === 0}
            component={NavLinkEl}
            to={paths.assistantHistory(id)}
            startIcon={<Icon icon="material-symbols:arrow-upward-rounded" width={16} />}
          >
            Publish changes
          </Button>
        </Stack>
      </Box>

      {draftCount > 0 && (
        <Callout
          icon="material-symbols:edit-outline-rounded"
          tone="pri"
          action={
            <>
              <SmBtn variant="outlined" component={NavLinkEl} to={paths.assistantHistory(id)}>
                Review
              </SmBtn>
              <SmBtn color="inherit" onClick={() => void discard()}>
                Discard
              </SmBtn>
            </>
          }
        >
          <b>{draftCount} unpublished change{draftCount > 1 ? "s" : ""}.</b> People keep using version {data?.ver} until you
          publish. Publishing runs the test questions first.
        </Callout>
      )}

      <Stack
        component="nav"
        aria-label="Assistant sections"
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

      <Outlet />
    </PageShell>
  );
};

export default AssistantLayout;
