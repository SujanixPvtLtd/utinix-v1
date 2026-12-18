import { useState } from "react";
import { useNavigate } from "react-router";
import { useSnackbar } from "notistack";
import { Icon } from "@iconify/react";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import MenuItem from "@mui/material/MenuItem";
import Stack from "@mui/material/Stack";
import TextField from "@mui/material/TextField";
import Typography from "@mui/material/Typography";
import { KindBdg } from "components/sections/agents/refUi";
import { Bdg, Callout, Fld, PageShell, PHead, RefCard } from "components/sections/assistants/ui";
import { levelName } from "components/sections/agents/AgentLevelChip";
import { paths } from "routes/paths";
import { createAgent, draftAgent, testRun, type AgentDraft } from "services/api/agents";

const EXAMPLES = [
  "Every Friday, find new-connection applications pending more than 15 days in Division 4 and remind the section officers",
  "Each morning, check yesterday's collections against the bank statement and list differences",
  "When a vendor misses a delivery date, draft a reminder citing the contract clause",
];

const AgentNewPage = (): JSX.Element => {
  const navigate = useNavigate();
  const { enqueueSnackbar } = useSnackbar();
  const [goal, setGoal] = useState("");
  const [draft, setDraft] = useState<AgentDraft | null>(null);
  const [name, setName] = useState("");
  const [steps, setSteps] = useState<string[]>([]);
  const [level, setLevel] = useState<1 | 2 | 3>(2);
  const [trigger, setTrigger] = useState("");
  const [busy, setBusy] = useState(false);

  const makeDraft = async (): Promise<void> => {
    if (goal.trim() === "") return;
    setBusy(true);
    try {
      const d = await draftAgent(goal.trim());
      setDraft(d);
      setName(d.name);
      setSteps(d.plan.map((p) => p.title));
      setTrigger(d.trigger);
      setLevel(2);
    } catch {
      enqueueSnackbar("Could not draft the agent", { variant: "error" });
    } finally {
      setBusy(false);
    }
  };

  const save = async (andTest: boolean): Promise<void> => {
    setBusy(true);
    try {
      const a = await createAgent({
        name: name.trim() === "" ? "My agent" : name.trim(),
        desc: goal.trim(),
        level,
        trigger,
        plan: steps,
      });
      enqueueSnackbar("Saved as a draft", { variant: "success" });
      if (andTest) {
        const r = await testRun(a.id);
        void navigate(paths.run(r.id));
      } else {
        void navigate(paths.agent(a.id));
      }
    } catch {
      enqueueSnackbar("Could not save the agent", { variant: "error" });
    } finally {
      setBusy(false);
    }
  };

  return (
    <PageShell narrow>
      <PHead
        title="New agent"
        description="Describe the job in plain words. Utinix drafts the plan, the tools it needs and safe limits. You test it on sample data before it touches real records."
      />
      <RefCard>
        <Typography component="label" htmlFor="agg" sx={{ fontSize: 13, fontWeight: 600 }}>
          What should the agent do?
        </Typography>
        <TextField id="agg" multiline minRows={4} size="small" placeholder="e.g. Every Friday, find…" value={goal} onChange={(e) => { setGoal(e.target.value); }} />
        <Stack direction="row" sx={{ flexWrap: "wrap", gap: "6px" }}>
          {EXAMPLES.map((e) => (
            <Button
              key={e}
              variant="outlined"
              color="inherit"
              onClick={() => { setGoal(e); }}
              sx={{ height: "auto", py: "6px", px: "12px", fontSize: 13, fontWeight: 400, borderRadius: "15px", textAlign: "left", whiteSpace: "normal", borderColor: "var(--color-line)" }}
            >
              {e.length > 70 ? `${e.slice(0, 68)}…` : e}
            </Button>
          ))}
        </Stack>
        <Stack direction="row" sx={{ justifyContent: "flex-end" }}>
          <Button
            variant="contained"
            disabled={busy}
            startIcon={<Icon icon="material-symbols:auto-awesome-outline-rounded" width={16} />}
            onClick={() => void makeDraft()}
          >
            Draft the agent
          </Button>
        </Stack>
      </RefCard>

      {draft !== null && (
        <RefCard sx={{ gap: "14px" }}>
          <Stack direction="row" sx={{ alignItems: "center" }}>
            <Typography component="h3" sx={{ flex: 1, fontSize: 16, fontWeight: 600 }}>Draft</Typography>
            <Bdg>Not saved yet</Bdg>
          </Stack>
          <Fld label="Name" htmlFor="agn">
            <TextField id="agn" size="small" value={name} onChange={(e) => { setName(e.target.value); }} />
          </Fld>
          <Stack sx={{ gap: 1 }}>
            <Typography sx={{ fontSize: 13, fontWeight: 600 }}>Plan</Typography>
            {steps.map((st, i) => (
              <Stack key={draft.plan[i]?.title ?? String(i)} direction="row" spacing={1.25} sx={{ alignItems: "center" }}>
                <Typography sx={{ fontSize: 12, color: "text.secondary", width: 18 }}>{i + 1}</Typography>
                <TextField
                  size="small"
                  fullWidth
                  value={st}
                  slotProps={{ htmlInput: { "aria-label": `Step ${String(i + 1)}` } }}
                  onChange={(e) => { setSteps((s) => s.map((x, j) => (j === i ? e.target.value : x))); }}
                />
                <KindBdg kind={draft.plan[i]?.kind ?? "think"} icon={false} />
              </Stack>
            ))}
          </Stack>
          <Box sx={{ display: "grid", gap: "16px", gridTemplateColumns: { xs: "1fr", md: "repeat(2, minmax(0, 1fr))" } }}>
            <Fld label="Autonomy level" htmlFor="agnl">
              <TextField id="agnl" select size="small" value={level} onChange={(e) => { setLevel(Number(e.target.value) as 1 | 2 | 3); }}>
                <MenuItem value={1}>Level 1 · {levelName(1)}</MenuItem>
                <MenuItem value={2}>Level 2 · {levelName(2)}</MenuItem>
                <MenuItem value={3}>Level 3 · {levelName(3)} (needs IT approval)</MenuItem>
              </TextField>
            </Fld>
            <Fld label="Runs" htmlFor="agnt">
              <TextField id="agnt" select size="small" value={trigger} onChange={(e) => { setTrigger(e.target.value); }}>
                {draft.triggerOptions.map((o) => (
                  <MenuItem key={o} value={o}>{o}</MenuItem>
                ))}
              </TextField>
            </Fld>
          </Box>
          <Callout icon="material-symbols:shield-outline-rounded">{draft.summary}</Callout>
          <Stack direction="row" spacing={1} sx={{ justifyContent: "flex-end" }}>
            <Button variant="outlined" disabled={busy} onClick={() => void save(false)}>Save as draft</Button>
            <Button
              variant="contained"
              disabled={busy}
              startIcon={<Icon icon="material-symbols:play-arrow-outline-rounded" width={16} />}
              onClick={() => void save(true)}
            >
              Save and test on sample data
            </Button>
          </Stack>
        </RefCard>
      )}
    </PageShell>
  );
};

export default AgentNewPage;
