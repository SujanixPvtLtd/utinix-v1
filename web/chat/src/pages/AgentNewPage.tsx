import { useState } from "react";
import { useNavigate } from "react-router";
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

interface Template { id: string; name: string; desc: string }

const TEMPLATES: Template[] = [
  { id: "overdue-reminders", name: "Overdue bill reminders", desc: "Find overdue accounts, draft SMS, send after approval." },
  { id: "complaint-triage", name: "Complaint triage", desc: "Classify and route new complaints into the right queue." },
  { id: "meter-read-check", name: "Meter read anomaly check", desc: "Scan daily reads for jumps and open tickets." },
];

const AgentNewPage = (): JSX.Element => {
  const [step, setStep] = useState(0);
  const [templateId, setTemplateId] = useState<string | null>(null);
  const [goal, setGoal] = useState("");
  const navigate = useNavigate();

  const next = (): void => setStep((s) => s + 1);
  const back = (): void => setStep((s) => Math.max(0, s - 1));

  const create = (): void => {
    // stubbed; MSW would accept POST /agents and return { id }
    navigate("/agents");
  };

  return (
    <Box sx={{ px: { xs: 2.5, md: 5 }, py: { xs: 3, md: 4 }, maxWidth: 960, mx: "auto" }}>
      <PageHeader title="New agent" description="Pick a template, describe the goal, review the plan." />

      <Stepper activeStep={step} sx={{ mb: 4 }}>
        <Step><StepLabel>Template</StepLabel></Step>
        <Step><StepLabel>Goal</StepLabel></Step>
        <Step><StepLabel>Review</StepLabel></Step>
      </Stepper>

      {step === 0 && (
        <Stack spacing={2}>
          {TEMPLATES.map((t) => (
            <Paper
              key={t.id}
              component="button"
              type="button"
              elevation={0}
              onClick={() => setTemplateId(t.id)}
              sx={{
                textAlign: "left",
                p: 2.5,
                borderRadius: 3,
                border: templateId === t.id ? "1.5px solid var(--color-primary)" : "1px solid var(--color-line)",
                bgcolor: "var(--color-surface)",
                cursor: "pointer",
              }}
            >
              <Typography variant="subtitle1" sx={{ fontWeight: 600 }}>{t.name}</Typography>
              <Typography variant="body2" sx={{ color: "text.secondary" }}>{t.desc}</Typography>
            </Paper>
          ))}
        </Stack>
      )}

      {step === 1 && (
        <Paper elevation={0} sx={{ p: 3, borderRadius: 3, border: "1px solid var(--color-line)", bgcolor: "var(--color-surface)" }}>
          <Typography variant="subtitle1" sx={{ fontWeight: 700, mb: 2 }}>What should it do?</Typography>
          <TextField
            value={goal}
            onChange={(e) => setGoal(e.target.value)}
            placeholder="Example: Every Monday at 9, find invoices overdue > 14 days and draft SMS reminders."
            multiline
            minRows={5}
            fullWidth
          />
        </Paper>
      )}

      {step === 2 && (
        <Paper elevation={0} sx={{ p: 3, borderRadius: 3, border: "1px solid var(--color-line)", bgcolor: "var(--color-surface)" }}>
          <Typography variant="subtitle1" sx={{ fontWeight: 700, mb: 2 }}>Review</Typography>
          <Typography variant="body2"><b>Template:</b> {TEMPLATES.find((t) => t.id === templateId)?.name ?? "—"}</Typography>
          <Typography variant="body2" sx={{ mt: 1 }}><b>Goal:</b> {goal || "—"}</Typography>
          <Typography variant="body2" sx={{ mt: 1 }}><b>Autonomy:</b> L2 Approve each action (can change later)</Typography>
          <Typography variant="body2" sx={{ mt: 1 }}><b>Default limits:</b> 20 steps · 10 minutes · ₹200 · 200 records</Typography>
        </Paper>
      )}

      <Stack direction="row" justifyContent="space-between" sx={{ mt: 3 }}>
        <Button onClick={back} disabled={step === 0}>Back</Button>
        {step < 2 ? (
          <Button
            variant="contained"
            onClick={next}
            disabled={(step === 0 && templateId === null) || (step === 1 && goal.trim() === "")}
          >
            Next
          </Button>
        ) : (
          <Button variant="contained" onClick={create}>Create agent</Button>
        )}
      </Stack>
    </Box>
  );
};

export default AgentNewPage;
