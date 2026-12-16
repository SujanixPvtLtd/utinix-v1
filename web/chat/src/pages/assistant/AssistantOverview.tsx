import Box from "@mui/material/Box";
import Paper from "@mui/material/Paper";
import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";
import { Icon } from "@iconify/react";

interface Kpi { label: string; value: string }
interface Gap { question: string; asked: number; last: string }
interface Feedback { user: string; thumb: "up" | "down"; question: string; note?: string; date: string }
interface Change { at: string; by: string; summary: string }

export interface AssistantOverviewProps {
  kpis: Kpi[];
  gaps: Gap[];
  feedback: Feedback[];
  knowledgeSummary: string;
  recentChanges: Change[];
}

const AssistantOverview = ({
  kpis,
  gaps,
  feedback,
  knowledgeSummary,
  recentChanges,
}: AssistantOverviewProps): JSX.Element => (
  <Stack spacing={3}>
    <Box sx={{ display: "grid", gap: 2, gridTemplateColumns: { xs: "1fr", sm: "repeat(2, 1fr)", md: "repeat(4, 1fr)" } }}>
      {kpis.map((k) => (
        <Paper key={k.label} elevation={0} sx={{ p: 2.5, borderRadius: 3, bgcolor: "var(--color-bg2)" }}>
          <Typography variant="caption" sx={{ color: "text.secondary", textTransform: "uppercase" }}>
            {k.label}
          </Typography>
          <Typography variant="h5" sx={{ fontWeight: 700, mt: 0.5 }}>{k.value}</Typography>
        </Paper>
      ))}
    </Box>

    <Box sx={{ display: "grid", gap: 3, gridTemplateColumns: { xs: "1fr", md: "2fr 1fr" } }}>
      <Paper elevation={0} sx={{ p: 2.5, borderRadius: 3, bgcolor: "var(--color-bg2)" }}>
        <Typography variant="h6" sx={{ fontWeight: 700 }}>Questions it can't answer yet</Typography>
        <Stack divider={<Box sx={{ height: 1, bgcolor: "var(--color-line)" }} />} sx={{ mt: 2 }}>
          {gaps.map((g, i) => (
            <Stack key={i} direction="row" sx={{ alignItems: "center", py: 1.5 }} spacing={2}>
              <Icon icon="material-symbols:help-outline-rounded" width={18} />
              <Stack sx={{ flex: 1 }}>
                <Typography variant="body2" sx={{ fontWeight: 500 }}>{g.question}</Typography>
                <Typography variant="caption" sx={{ color: "text.secondary" }}>
                  Asked {g.asked} times · last {g.last}
                </Typography>
              </Stack>
            </Stack>
          ))}
          {gaps.length === 0 && (
            <Typography variant="body2" sx={{ color: "text.secondary", py: 1 }}>No open gaps.</Typography>
          )}
        </Stack>
      </Paper>

      <Stack spacing={2}>
        <Paper elevation={0} sx={{ p: 2.5, borderRadius: 3, bgcolor: "var(--color-bg2)" }}>
          <Typography variant="subtitle2" sx={{ fontWeight: 700, mb: 1 }}>Knowledge</Typography>
          <Typography variant="body2" sx={{ color: "text.secondary" }}>{knowledgeSummary}</Typography>
        </Paper>
        <Paper elevation={0} sx={{ p: 2.5, borderRadius: 3, bgcolor: "var(--color-bg2)" }}>
          <Typography variant="subtitle2" sx={{ fontWeight: 700, mb: 1 }}>Recent changes</Typography>
          <Stack spacing={1}>
            {recentChanges.map((c, i) => (
              <Typography key={i} variant="body2">
                <b>{c.by}</b> · {c.summary} <Typography component="span" variant="caption" sx={{ color: "text.secondary" }}>{c.at}</Typography>
              </Typography>
            ))}
          </Stack>
        </Paper>
      </Stack>
    </Box>

    <Paper elevation={0} sx={{ p: 2.5, borderRadius: 3, bgcolor: "var(--color-bg2)" }}>
      <Typography variant="h6" sx={{ fontWeight: 700 }}>Recent feedback</Typography>
      <Stack divider={<Box sx={{ height: 1, bgcolor: "var(--color-line)" }} />} sx={{ mt: 2 }}>
        {feedback.map((f, i) => (
          <Stack key={i} direction="row" spacing={2} sx={{ alignItems: "flex-start", py: 1.5 }}>
            <Icon
              icon={f.thumb === "up" ? "material-symbols:thumb-up-rounded" : "material-symbols:thumb-down-rounded"}
              width={18}
              color={f.thumb === "up" ? "var(--color-ok-t)" : "var(--color-err-t)"}
            />
            <Stack sx={{ flex: 1 }}>
              <Typography variant="body2"><b>{f.user}</b> on “{f.question}”</Typography>
              {f.note !== undefined && (
                <Typography variant="caption" sx={{ color: "text.secondary" }}>{f.note}</Typography>
              )}
            </Stack>
            <Typography variant="caption" sx={{ color: "text.secondary" }}>{f.date}</Typography>
          </Stack>
        ))}
      </Stack>
    </Paper>
  </Stack>
);

export default AssistantOverview;
