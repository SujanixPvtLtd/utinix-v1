import { useState } from "react";
import { Link as RouterLink, useNavigate, useParams } from "react-router";
import useSWR from "swr";
import { Icon } from "@iconify/react";
import { useSnackbar } from "notistack";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Checkbox from "@mui/material/Checkbox";
import Dialog from "@mui/material/Dialog";
import DialogActions from "@mui/material/DialogActions";
import DialogContent from "@mui/material/DialogContent";
import DialogTitle from "@mui/material/DialogTitle";
import FormControlLabel from "@mui/material/FormControlLabel";
import InputAdornment from "@mui/material/InputAdornment";
import MenuItem from "@mui/material/MenuItem";
import Skeleton from "@mui/material/Skeleton";
import Stack from "@mui/material/Stack";
import TextField from "@mui/material/TextField";
import Typography from "@mui/material/Typography";
import SuggestDialog from "components/sections/assistants/SuggestDialog";
import AssistantDrawer from "components/sections/assistants/AssistantDrawer";
import AssistantCard, {
  type AssistantCardData,
} from "components/sections/assistants/AssistantCard";
import { Bdg, Callout, Fld, IconBox, PHead, PageShell, RefCard, SmBtn } from "components/sections/assistants/ui";
import { paths } from "routes/paths";
import { useChat } from "providers/ChatProvider";
import {
  createAssistant,
  requestPublish,
  type AssistantDetail,
} from "services/api/assistants";

const grid3 = { display: "grid", gap: "16px", gridTemplateColumns: { xs: "1fr", sm: "repeat(2, minmax(0, 1fr))", md: "repeat(3, minmax(0, 1fr))" } };
const grid2 = { display: "grid", gap: "16px", gridTemplateColumns: { xs: "1fr", md: "repeat(2, minmax(0, 1fr))" } };

type View = "all" | "owned" | "mine" | "dept";

const statusBdg = (s: AssistantCardData["status"]): JSX.Element => (
  <Bdg tone={s === "live" ? "ok" : s === "pilot" || s === "pendingApproval" ? "warn" : "neutral"}>
    {s === "live" ? "Live" : s === "pilot" ? "Pilot" : s === "private" ? "Private" : "Pending approval"}
  </Bdg>
);

const AssistantsPage = (): JSX.Element => {
  const { dept: param } = useParams<{ dept?: string }>();
  const navigate = useNavigate();
  const { enqueueSnackbar } = useSnackbar();
  const { setAssistant } = useChat();
  const view: View = param === undefined ? "all" : param === "owned" || param === "mine" ? param : "dept";
  const dept = view === "dept" ? decodeURIComponent(param ?? "") : "";
  const [q, setQ] = useState("");
  const [openId, setOpenId] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);
  const [suggestFor, setSuggestFor] = useState<AssistantDetail | null>(null);

  const key =
    view === "owned" || view === "mine"
      ? `/assistants?scope=${view}`
      : view === "dept"
        ? `/assistants?dept=${encodeURIComponent(dept)}`
        : "/assistants";
  const { data, isLoading, mutate } = useSWR<{ items: AssistantCardData[] }>(key);

  const items = (data?.items ?? []).filter(
    (a) => q.trim() === "" || `${a.name} ${a.desc} ${a.dept}`.toLowerCase().includes(q.trim().toLowerCase()),
  );

  const startChat = (id: string): void => {
    setAssistant(id);
    setOpenId(null);
    void navigate("/");
  };

  const reqPublish = async (id: string): Promise<void> => {
    try {
      await requestPublish(id);
      await mutate();
      enqueueSnackbar("Sent to admins for approval", { variant: "success" });
    } catch {
      enqueueSnackbar("Could not send the request", { variant: "error" });
    }
  };

  const createBtn = (
    <Button variant="contained" startIcon={<Icon icon="material-symbols:add-rounded" width={18} />} onClick={() => { setCreating(true); }}>
      Create assistant
    </Button>
  );

  return (
    <PageShell>
      {view === "owned" && (
        <PHead
          title="Owned by me"
          description="Assistants you're the owner of. You can change their setup, add and update their knowledge, and publish new versions."
        />
      )}
      {view === "mine" && (
        <PHead
          title="Made by me"
          description="Assistants you built. Private ones only you can use; publishing to a group needs an admin's approval."
        >
          {createBtn}
        </PHead>
      )}
      {(view === "all" || view === "dept") && (
        <PHead
          title={view === "dept" ? `${dept} assistants` : "Assistants"}
          description="Ready-made assistants for each department, each answering from its own approved documents."
        >
          {createBtn}
        </PHead>
      )}

      {(view === "all" || view === "dept") && (
        <TextField
          size="small"
          placeholder="Search assistants"
          value={q}
          onChange={(e) => { setQ(e.target.value); }}
          sx={{ maxWidth: 420, "& .MuiOutlinedInput-root": { borderRadius: "20px", bgcolor: "var(--color-bg3)", height: 40, "& fieldset": { border: 0 } } }}
          slotProps={{
            htmlInput: { "aria-label": "Search assistants" },
            input: {
              startAdornment: (
                <InputAdornment position="start">
                  <Icon icon="material-symbols:search-rounded" width={18} />
                </InputAdornment>
              ),
            },
          }}
        />
      )}

      {view === "owned" ? (
        <Box sx={grid2}>
          {items.map((a) => (
            <RefCard key={a.id} sx={{ gap: "12px" }}>
              <Stack direction="row" spacing={1.5} sx={{ alignItems: "center" }}>
                <IconBox icon={a.icon} size={44} tone={a.staffBuilt === true ? "sec" : "pri"} />
                <Box sx={{ flex: 1, minWidth: 0 }}>
                  <Typography sx={{ fontSize: 16, fontWeight: 700, display: "block" }}>{a.name}</Typography>
                  <Typography sx={{ fontSize: 12, color: "text.secondary" }}>
                    {a.dept} · version {a.ownedStats?.version}
                  </Typography>
                </Box>
                {statusBdg(a.status)}
              </Stack>
              <Typography sx={{ fontSize: 13, color: "text.secondary" }}>{a.desc}</Typography>
              <Stack direction="row" sx={{ gap: 2, flexWrap: "wrap", fontSize: 12, alignItems: "center" }}>
                <span><b>{(a.ownedStats?.questions ?? 0).toLocaleString("en-IN")}</b> <Box component="span" sx={{ color: "text.secondary" }}>questions</Box></span>
                <span><b>{a.ownedStats?.helpfulPct}%</b> <Box component="span" sx={{ color: "text.secondary" }}>helpful</Box></span>
                <span><b>{a.ownedStats?.documents}</b> <Box component="span" sx={{ color: "text.secondary" }}>documents</Box></span>
                {(a.ownedStats?.unanswered ?? 0) > 0 && <Bdg tone="warn">{a.ownedStats?.unanswered} unanswered questions</Bdg>}
                {(a.ownedStats?.unpublished ?? 0) > 0 && <Bdg tone="pri">{a.ownedStats?.unpublished} unpublished</Bdg>}
              </Stack>
              <Stack direction="row" spacing={1}>
                <SmBtn variant="contained" component={RouterLink} to={paths.assistant(a.id)} startIcon={<Icon icon="material-symbols:tune-rounded" width={16} />}>
                  Manage
                </SmBtn>
                <SmBtn variant="outlined" component={RouterLink} to={paths.assistantKnowledge(a.id)} startIcon={<Icon icon="material-symbols:add-rounded" width={16} />}>
                  Add knowledge
                </SmBtn>
                <SmBtn color="inherit" onClick={() => { startChat(a.id); }} startIcon={<Icon icon="material-symbols:chat-bubble-outline-rounded" width={16} />}>
                  Chat
                </SmBtn>
              </Stack>
            </RefCard>
          ))}
        </Box>
      ) : view === "mine" ? (
        <Box sx={grid3}>
          {items.map((a) => (
            <RefCard key={a.id}>
              <Stack direction="row" sx={{ alignItems: "center" }}>
                <IconBox icon="material-symbols:auto-awesome-outline-rounded" tone="sec" />
                <Box sx={{ flex: 1 }} />
                {statusBdg(a.status)}
              </Stack>
              <Typography sx={{ fontSize: 16, fontWeight: 700 }}>{a.name}</Typography>
              <Typography sx={{ fontSize: 13, color: "text.secondary" }}>{a.desc}</Typography>
              <Stack direction="row" spacing={1}>
                <SmBtn variant="outlined" component={RouterLink} to={paths.assistant(a.id, "setup")} startIcon={<Icon icon="material-symbols:edit-outline-rounded" width={16} />}>
                  Edit
                </SmBtn>
                {a.status === "private" && (
                  <SmBtn variant="outlined" onClick={() => void reqPublish(a.id)}>
                    Request to publish
                  </SmBtn>
                )}
              </Stack>
            </RefCard>
          ))}
        </Box>
      ) : (
        <Box sx={grid3}>
          {isLoading && Array.from({ length: 6 }).map((_, i) => <Skeleton key={i} variant="rounded" height={170} />)}
          {!isLoading && items.map((a) => <AssistantCard key={a.id} a={a} onOpen={(x) => { setOpenId(x.id); }} />)}
        </Box>
      )}
      {!isLoading && items.length === 0 && view !== "owned" && view !== "mine" && (
        <Box sx={{ p: "48px 20px", textAlign: "center", color: "text.secondary" }}>No assistants match.</Box>
      )}

      {view === "owned" && (
        <Callout>IT assigns owners. To take over a ready-made assistant, ask its current owner to hand it over.</Callout>
      )}

      <AssistantDrawer
        id={openId}
        onClose={() => { setOpenId(null); }}
        onChat={startChat}
        onSuggest={(d) => { setSuggestFor(d); setOpenId(null); }}
      />

      <SuggestDialog
        target={suggestFor}
        onClose={() => { setSuggestFor(null); }}
      />

      <CreateDialog
        open={creating}
        onClose={() => { setCreating(false); }}
        onCreated={async (pending) => {
          setCreating(false);
          await mutate();
          enqueueSnackbar(pending ? "Created, sent to admins for publishing approval" : "Assistant created (private)", {
            variant: "success",
          });
          void navigate(paths.assistants("mine"));
        }}
      />
    </PageShell>
  );
};

const KNOWLEDGE_CHOICES = ["Meter Reading SOP v3 (project)", "Commercial circulars", "Tariff orders and supply code", "HR rules and circulars"];
const TOOL_CHOICES = ["Billing DB (read)", "ServiceNow (read)", "Save to e-Office (asks you first)"];

const CreateDialog = ({
  open,
  onClose,
  onCreated,
}: {
  open: boolean;
  onClose: () => void;
  onCreated: (pending: boolean) => Promise<void>;
}): JSX.Element => {
  const [name, setName] = useState("");
  const [desc, setDesc] = useState("");
  const [instructions, setInstructions] = useState("");
  const [collections, setCollections] = useState<string[]>([KNOWLEDGE_CHOICES[0] ?? ""]);
  const [tools, setTools] = useState<string[]>([]);
  const [scope, setScope] = useState<"me" | "request">("me");
  const [busy, setBusy] = useState(false);
  const [touched, setTouched] = useState(false);

  const toggle = (list: string[], v: string, set: (x: string[]) => void): void => {
    set(list.includes(v) ? list.filter((x) => x !== v) : [...list, v]);
  };

  const submit = async (): Promise<void> => {
    setTouched(true);
    if (name.trim() === "") return;
    setBusy(true);
    try {
      await createAssistant({
        name: name.trim(),
        desc: desc.trim(),
        instructions: instructions.trim(),
        collections,
        tools,
        publishScope: scope,
      });
      setName("");
      setDesc("");
      setInstructions("");
      setTouched(false);
      await onCreated(scope === "request");
    } finally {
      setBusy(false);
    }
  };

  return (
    <Dialog open={open} onClose={onClose} fullWidth maxWidth={false} slotProps={{ paper: { sx: { width: 760, maxWidth: "100%", borderRadius: "18px" } } }}>
      <DialogTitle sx={{ fontWeight: 700, fontSize: 19 }}>Create an assistant</DialogTitle>
      <DialogContent>
        <Stack spacing={2} sx={{ pt: 0.5 }}>
          <Box sx={grid2}>
            <Fld label="Name" htmlFor="na1">
              <TextField
                id="na1"
                size="small"
                placeholder="e.g. Exception code explainer"
                value={name}
                onChange={(e) => { setName(e.target.value); }}
                error={touched && name.trim() === ""}
                helperText={touched && name.trim() === "" ? "Give it a name" : undefined}
                autoFocus
              />
            </Fld>
            <Fld label="Short description" htmlFor="na2">
              <TextField id="na2" size="small" placeholder="What it helps with" value={desc} onChange={(e) => { setDesc(e.target.value); }} />
            </Fld>
          </Box>
          <Fld label="Instructions" htmlFor="na3">
            <TextField
              id="na3"
              multiline
              minRows={4}
              size="small"
              placeholder="Who it is for, what it should do, tone, format. It always cites sources."
              value={instructions}
              onChange={(e) => { setInstructions(e.target.value); }}
            />
          </Fld>
          <Box sx={grid2}>
            <Stack>
              <Typography sx={{ fontSize: 13, fontWeight: 600 }}>Answers from</Typography>
              {KNOWLEDGE_CHOICES.map((k) => (
                <FormControlLabel
                  key={k}
                  control={<Checkbox size="small" checked={collections.includes(k)} onChange={() => { toggle(collections, k, setCollections); }} />}
                  label={k}
                  slotProps={{ typography: { fontSize: 13 } }}
                />
              ))}
            </Stack>
            <Stack>
              <Typography sx={{ fontSize: 13, fontWeight: 600 }}>Can use</Typography>
              {TOOL_CHOICES.map((k) => (
                <FormControlLabel
                  key={k}
                  control={<Checkbox size="small" checked={tools.includes(k)} onChange={() => { toggle(tools, k, setTools); }} />}
                  label={k}
                  slotProps={{ typography: { fontSize: 13 } }}
                />
              ))}
            </Stack>
          </Box>
          <Fld label="Who can use it" htmlFor="na4">
            <TextField id="na4" select size="small" value={scope} onChange={(e) => { setScope(e.target.value as "me" | "request"); }}>
              <MenuItem value="me">Only me</MenuItem>
              <MenuItem value="request">Request to publish to Billing Operations (admin approval)</MenuItem>
            </TextField>
          </Fld>
          <Typography sx={{ fontSize: 12, color: "var(--color-text3)" }}>
            Guardrails and your organisation's policies apply to every assistant and can't be turned off.
          </Typography>
        </Stack>
      </DialogContent>
      <DialogActions sx={{ p: "14px 22px 20px" }}>
        <Button variant="outlined" onClick={onClose}>Cancel</Button>
        <Button variant="contained" disabled={busy} onClick={() => void submit()}>
          Create
        </Button>
      </DialogActions>
    </Dialog>
  );
};

export default AssistantsPage;
