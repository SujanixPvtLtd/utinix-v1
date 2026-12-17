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
import StatusChip, { type StatusTone } from "components/common/StatusChip";
import { duplicateAssistant, type AssistantDetail } from "services/api/assistants";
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

const tone: Record<string, StatusTone> = {
  live: "live",
  pilot: "pilot",
  private: "private",
  pendingApproval: "pendingApproval",
};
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
  const { data, error } = useSWR<AssistantDetail, Error>(id ? `/assistants/${id}` : null);
  const [busy, setBusy] = useState(false);

  const duplicate = async (): Promise<void> => {
    setBusy(true);
    try {
      const copy = await duplicateAssistant(id);
      enqueueSnackbar("Duplicated as a private copy", { variant: "success" });
      void navigate(paths.assistant(copy.id, "setup"));
    } catch {
      enqueueSnackbar("Could not duplicate the assistant", { variant: "error" });
    } finally {
      setBusy(false);
    }
  };

  const tryIt = (): void => {
    setAssistant(id);
    void navigate("/");
  };

  const draftCount = data?.draftChanges.length ?? 0;

  return (
    <Box sx={{ px: { xs: 2, md: 4 }, py: 3, maxWidth: 1280, mx: "auto", width: "100%" }}>
      <Button
        component={NavLinkEl}
        to={paths.assistants()}
        size="small"
        startIcon={<Icon icon="material-symbols:arrow-back-rounded" width={16} />}
        sx={{ textTransform: "none", color: "text.secondary", mb: 1 }}
      >
        Assistants
      </Button>
      {error !== undefined && <Alert severity="error">This assistant could not be loaded.</Alert>}
      <Stack
        direction={{ xs: "column", md: "row" }}
        spacing={2}
        sx={{ alignItems: { md: "flex-start" }, justifyContent: "space-between", mb: 2 }}
      >
        <Box>
          <Stack direction="row" spacing={1} sx={{ alignItems: "center", flexWrap: "wrap", mb: 0.5 }}>
            {data !== undefined && <StatusChip tone={tone[data.status] ?? "neutral"} label={label[data.status] ?? data.status} />}
            {data?.ver !== undefined && <StatusChip tone="neutral" label={`Version ${String(data.ver)}`} />}
            {data?.dept !== undefined && <StatusChip tone="neutral" label={data.dept} />}
            {data?.canEdit === true && <StatusChip tone="review" label={`You are the ${data.ownedByMe === true ? "owner" : "editor"}`} />}
          </Stack>
          <Typography variant="h4" sx={{ fontWeight: 700 }}>
            {data?.name ?? "Assistant"}
          </Typography>
          {data !== undefined && <Typography sx={{ color: "text.secondary" }}>{data.desc}</Typography>}
        </Box>
        <Stack direction="row" spacing={1}>
          <Button variant="outlined" disabled={busy} onClick={() => void duplicate()}>
            Duplicate
          </Button>
          <Button variant="outlined" onClick={tryIt}>
            Try it
          </Button>
          <Button
            variant="contained"
            disabled={draftCount === 0}
            component={NavLinkEl}
            to={paths.assistantHistory(id)}
          >
            Publish changes
          </Button>
        </Stack>
      </Stack>

      {data !== undefined && !data.canEdit && (
        <Alert severity="info">
          Only the owner can change this assistant. It is owned by {data.ownerName}. You can start a chat with it from the
          assistants list.
        </Alert>
      )}

      {draftCount > 0 && (
        <Alert
          severity="info"
          sx={{ mb: 2 }}
          action={
            <Button color="inherit" size="small" component={NavLinkEl} to={paths.assistantHistory(id)}>
              Review
            </Button>
          }
        >
          <b>{draftCount} unpublished change{draftCount > 1 ? "s" : ""}.</b> People keep using version {data?.ver} until you
          publish. Publishing runs the test questions first.
        </Alert>
      )}

      {(data === undefined || data.canEdit) && (<>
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
      </>)}
    </Box>
  );
};

export default AssistantLayout;
