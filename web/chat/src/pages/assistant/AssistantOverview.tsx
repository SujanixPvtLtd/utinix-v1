import { Link as RouterLink, useNavigate } from "react-router";
import { Icon } from "@iconify/react";
import Box from "@mui/material/Box";
import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";
import AvatarBubble from "components/common/AvatarBubble";
import { Callout, Kpi, KpiRow, RefCard, SmBtn, personColor } from "components/sections/assistants/ui";
import { paths } from "routes/paths";

interface KpiDto { label: string; value: string }
interface Gap { question: string; asked: number; last: string }
interface Feedback { user: string; thumb: "up" | "down"; question: string; note?: string; date: string }
interface Change { at: string; by: string; summary: string }

export interface AssistantOverviewProps {
  kpis: KpiDto[];
  gaps: Gap[];
  feedback: Feedback[];
  knowledge: { collectionsSearched: number; ownDocuments: number; curatedAnswers: number; lastUpdated: string };
  recentChanges: Change[];
  assistantId: string;
}

const kpiMeta: Array<{ icon: string; tone: "pri" | "ok" | "warn" | "sec" }> = [
  { icon: "material-symbols:chat-bubble-outline-rounded", tone: "pri" },
  { icon: "material-symbols:thumb-up-outline-rounded", tone: "ok" },
  { icon: "material-symbols:search-rounded", tone: "warn" },
  { icon: "material-symbols:check-rounded", tone: "sec" },
];

const AssistantOverview = ({
  kpis,
  gaps,
  feedback,
  knowledge,
  recentChanges,
  assistantId,
}: AssistantOverviewProps): JSX.Element => {
  const navigate = useNavigate();
  const closeGap = (q: string, mode: "qa" | "doc"): void => {
    void navigate(`${paths.assistantKnowledge(assistantId)}?for=${encodeURIComponent(q)}&mode=${mode}`);
  };
  return (
    <>
      <KpiRow>
        {kpis.map((k, i) => (
          <Kpi key={k.label} icon={kpiMeta[i]?.icon ?? ""} tone={kpiMeta[i]?.tone ?? "pri"} value={k.value} label={k.label} />
        ))}
      </KpiRow>

      <Box sx={{ display: "flex", gap: "24px", alignItems: "flex-start", flexWrap: "wrap" }}>
        <Stack sx={{ flex: "999 1 520px", minWidth: 0, gap: "16px" }}>
          <RefCard>
            <Stack direction="row" sx={{ alignItems: "center" }}>
              <Typography component="h3" sx={{ flex: 1, fontSize: 16, fontWeight: 600 }}>Questions it couldn't answer</Typography>
              <Typography sx={{ fontSize: 12, color: "text.secondary" }}>Last 30 days</Typography>
            </Stack>
            <Typography sx={{ fontSize: 13, color: "text.secondary" }}>
              Nothing in its documents covered these. Add a document or a curated answer to close the gap.
            </Typography>
            {gaps.length > 0 ? (
              <Box sx={{ border: "1px solid var(--color-line)", borderRadius: "14px", overflow: "hidden" }}>
                {gaps.map((g) => (
                  <Stack
                    key={g.question}
                    direction="row"
                    sx={{ alignItems: "center", gap: "14px", p: "14px 18px", borderBottom: "1px solid var(--color-line)", "&:last-child": { borderBottom: 0 } }}
                  >
                    <Box sx={{ flex: 1, minWidth: 0 }}>
                      <Typography sx={{ fontSize: 13, fontWeight: 700 }}>{g.question}</Typography>
                      <Typography sx={{ fontSize: 12, color: "text.secondary" }}>
                        Asked {g.asked} times · last {g.last}
                      </Typography>
                    </Box>
                    <SmBtn variant="outlined" onClick={() => { closeGap(g.question, "qa"); }}>
                      Write an answer
                    </SmBtn>
                    <SmBtn
           
           variant="contained"
           startIcon={<Icon icon="material-symbols:add-rounded" width={14} />}
           onClick={() => { closeGap(g.question, "doc"); }}
          >
                      Add a document
                    </SmBtn>
                  </Stack>
                ))}
              </Box>
            ) : (
              <Typography sx={{ fontSize: 13, color: "text.secondary" }}>No gaps right now.</Typography>
            )}
          </RefCard>

          <RefCard>
            <Typography component="h3" sx={{ fontSize: 16, fontWeight: 600 }}>What people said</Typography>
            {feedback.map((f) => {
              const c = personColor(f.user);
              return (
                <Stack key={`${f.user}${f.question}`} direction="row" spacing={1.25} sx={{ alignItems: "flex-start", fontSize: 13 }}>
                  <AvatarBubble name={f.user} size={28} bg={c.bg} fg={c.fg} />
                  <Box sx={{ flex: 1 }}>
                    <b>{f.user}</b> <Box component="span" sx={{ color: "text.secondary" }}>on “{f.question}”</Box>
                    {f.note !== undefined && f.note !== "" && <Box sx={{ display: "block" }}>{f.note}</Box>}
                  </Box>
                  <Box sx={{ color: f.thumb === "up" ? "var(--color-ok-t)" : "var(--color-err-t)", display: "flex" }}>
                    <Icon
                      icon="material-symbols:thumb-up-outline-rounded"
                      width={18}
                      style={f.thumb === "down" ? { transform: "scaleY(-1)" } : undefined}
                    />
                  </Box>
                  <Box sx={{ width: 50, textAlign: "right", fontSize: 12, color: "var(--color-text3)" }}>{f.date}</Box>
                </Stack>
              );
            })}
          </RefCard>
        </Stack>

        <Stack sx={{ flex: "1 1 320px", minWidth: 0, gap: "16px" }}>
          <RefCard outlined={false}>
            <Typography component="h3" sx={{ fontSize: 16, fontWeight: 600 }}>Knowledge</Typography>
            <Box sx={{ display: "grid", gridTemplateColumns: "auto 1fr", gap: "6px 14px", fontSize: 14 }}>
              <Box sx={{ color: "text.secondary" }}>Collections</Box>
              <span>{knowledge.collectionsSearched} searched</span>
              <Box sx={{ color: "text.secondary" }}>Own documents</Box>
              <span>{knowledge.ownDocuments}</span>
              <Box sx={{ color: "text.secondary" }}>Curated answers</Box>
              <span>{knowledge.curatedAnswers}</span>
              <Box sx={{ color: "text.secondary" }}>Last updated</Box>
              <span>{knowledge.lastUpdated}</span>
            </Box>
            <SmBtn
       
       variant="outlined"
       component={RouterLink}
       to={paths.assistantKnowledge(assistantId)}
       startIcon={<Icon icon="material-symbols:add-rounded" width={14} />}
       sx={{ alignSelf: "flex-start" }}
      >
              Add knowledge
            </SmBtn>
          </RefCard>
          <RefCard outlined={false}>
            <Typography component="h3" sx={{ fontSize: 16, fontWeight: 600 }}>Recent changes</Typography>
            {recentChanges.map((c) => {
              const col = personColor(c.by);
              const m = /^(v\d+)\s(.*)$/.exec(c.summary);
              return (
                <Stack key={c.summary} direction="row" spacing={1.25} sx={{ alignItems: "flex-start", fontSize: 13 }}>
                  <AvatarBubble name={c.by} size={26} bg={col.bg} fg={col.fg} />
                  <Box sx={{ flex: 1 }}>
                    <b>{m?.[1] ?? ""}</b> {m?.[2] ?? c.summary}
                    <Box sx={{ display: "block", fontSize: 12, color: "var(--color-text3)" }}>{c.at}</Box>
                  </Box>
                </Stack>
              );
            })}
            <Typography component={RouterLink} to={paths.assistantHistory(assistantId)} sx={{ fontSize: 13, color: "primary.main", textDecoration: "none" }}>
              All versions
            </Typography>
          </RefCard>
          <Callout icon="material-symbols:shield-outline-rounded">
            Your organisation's guardrails apply to every version. Who can use the assistant and which systems it can write to are set by IT.
          </Callout>
        </Stack>
      </Box>
    </>
  );
};

export default AssistantOverview;
