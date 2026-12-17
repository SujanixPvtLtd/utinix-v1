import { useState } from "react";
import { useNavigate } from "react-router";
import useSWR from "swr";
import { useSnackbar } from "notistack";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Paper from "@mui/material/Paper";
import Stack from "@mui/material/Stack";
import Step from "@mui/material/Step";
import StepLabel from "@mui/material/StepLabel";
import Stepper from "@mui/material/Stepper";
import TextField from "@mui/material/TextField";
import Typography from "@mui/material/Typography";
import PageHeader from "components/common/PageHeader";
import AgentLevelChip from "components/sections/agents/AgentLevelChip";
import { paths } from "routes/paths";
import { createAgent, type AgentTemplate } from "services/api/agents";

const CUSTOM = "custom";
const EXAMPLES = [
  "Every Friday, find new-connection applications pending more than 15 days in Division 4 and remind the section officers",
  "Each morning, check yesterday's collections against the bank statement and list differences",
  "When a vendor misses a delivery date, draft a reminder citing the contract clause",
];

const AgentNewPage = (): JSX.Element => {
  const [step, setStep] = useState(0);
  const [templateId, setTemplateId] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [goal, setGoal] = useState("");
  const [busy, setBusy] = useState(false);
  const navigate = useNavigate();
  const { enqueueSnackbar } = useSnackbar();
  const { data } = useSWR<{ items: AgentTemplate[] }>("/agents/templates");
  const templates = data?.items ?? [];
  const tpl = templates.find((t) => t.id === templateId);

  const choose = (id: string): void => {
    setTemplateId(id);
    const t = templates.find((x) => x.id === id);
    if (t !== undefined) {
      setName(t.name);
      if (goal === "") setGoal(t.desc);
    }
  };

  const create = async (): Promise<void> => {
    setBusy(true);
    try {
      const a = await createAgent({
        name: name.trim() === "" ? "My agent" : name.trim(),
        desc: goal.trim(),
        ...(tpl !== undefined && { dept: tpl.dept, level: tpl.level }),
      });
      enqueueSnackbar("Saved as a draft. Test it on sample data before running.", { variant: "success" });
      void navigate(paths.agent(a.id));
    } catch {
      enqueueSnackbar("Could not create the agent", { variant: "error" });
    } finally {
      setBusy(false);
    }
  };

  return (
    <Box sx={{ px: { xs: 2.5, md: 5 }, py: { xs: 3, md: 4 }, maxWidth: 960, mx: "auto" }}>
      <PageHeader
        title="New agent"
        description="Pick a starting point, describe the job in plain words, review. You test it on sample data before it touches real records."
      />

      <Stepper activeStep={step} sx={{ mb: 4 }}>
        <Step><StepLabel>Start from</StepLabel></Step>
        <Step><StepLabel>Goal</StepLabel></Step>
        <Step><StepLabel>Review</StepLabel></Step>
      </Stepper>

      {step === 0 && (
        <Box sx={{ display: "grid", gap: 2, gridTemplateColumns: { xs: "1fr", md: "repeat(2, 1fr)" } }}>
          {[{ id: CUSTOM, name: "Describe your own", desc: "Write the job in plain words. Utinix drafts the plan and safe limits.", level: undefined as 1 | 2 | 3 | 4 | undefined }, ...templates].map((t) => (
            <Paper
              key={t.id}
              component="button"
              type="button"
              elevation={0}
              onClick={() => { choose(t.id); }}
              sx={{
                textAlign: "left",
                font: "inherit",
                color: "inherit",
                p: 2.5,
                borderRadius: 3,
                border: templateId === t.id ? "1.5px solid var(--color-primary)" : "1px solid var(--color-line)",
                bgcolor: "var(--color-surface)",
                cursor: "pointer",
              }}
            >
              <Stack direction="row" sx={{ alignItems: "center", justifyContent: "space-between" }}>
                <Typography variant="subtitle1" sx={{ fontWeight: 600 }}>{t.name}</Typography>
                {t.level !== undefined && <AgentLevelChip level={t.level} />}
              </Stack>
              <Typography variant="body2" sx={{ color: "text.secondary" }}>{t.desc}</Typography>
            </Paper>
          ))}
        </Box>
      )}

      {step === 1 && (
        <Paper elevation={0} sx={{ p: 3, borderRadius: 3, border: "1px solid var(--color-line)", bgcolor: "var(--color-surface)" }}>
          <Typography variant="subtitle1" sx={{ fontWeight: 700, mb: 2 }}>What should it do?</Typography>
          <Stack spacing={2}>
            <TextField label="Name" value={name} onChange={(e) => { setName(e.target.value); }} />
            <TextField
              label="Goal"
              value={goal}
              onChange={(e) => { setGoal(e.target.value); }}
              placeholder="Example: Every Monday at 9, find invoices overdue more than 14 days and draft SMS reminders."
              multiline
              minRows={5}
              fullWidth
            />
            <Stack direction="row" sx={{ gap: 1, flexWrap: "wrap" }}>
              {EXAMPLES.map((e) => (
                <Button key={e} size="small" variant="outlined" sx={{ textTransform: "none", textAlign: "left" }} onClick={() => { setGoal(e); }}>
                  {e.length > 70 ? `${e.slice(0, 68)}...` : e}
                </Button>
              ))}
            </Stack>
          </Stack>
        </Paper>
      )}

      {step === 2 && (
        <Paper elevation={0} sx={{ p: 3, borderRadius: 3, border: "1px solid var(--color-line)", bgcolor: "var(--color-surface)" }}>
          <Typography variant="subtitle1" sx={{ fontWeight: 700, mb: 2 }}>Review</Typography>
          <Typography variant="body2"><b>Name:</b> {name || "My agent"}</Typography>
          <Typography variant="body2" sx={{ mt: 1 }}><b>Started from:</b> {tpl?.name ?? "Your own description"}</Typography>
          <Typography variant="body2" sx={{ mt: 1 }}><b>Goal:</b> {goal || "-"}</Typography>
          <Typography variant="body2" sx={{ mt: 1 }}><b>Autonomy:</b> Level 2, approve each action (change later, above level 2 needs IT approval)</Typography>
          <Typography variant="body2" sx={{ mt: 1 }}><b>Default limits:</b> 30 steps, 15 minutes, Rs 100, 500 records</Typography>
        </Paper>
      )}

      <Stack direction="row" sx={{ justifyContent: "space-between", mt: 3 }}>
        <Button onClick={() => { setStep((s) => Math.max(0, s - 1)); }} disabled={step === 0}>Back</Button>
        {step < 2 ? (
          <Button
            variant="contained"
            onClick={() => { setStep((s) => s + 1); }}
            disabled={(step === 0 && templateId === null) || (step === 1 && goal.trim() === "")}
          >
            Next
          </Button>
        ) : (
          <Button variant="contained" disabled={busy} onClick={() => void create()}>Save as draft</Button>
        )}
      </Stack>
    </Box>
  );
};

export default AgentNewPage;
