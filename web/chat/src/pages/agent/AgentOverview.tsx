import Box from "@mui/material/Box";
import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";
import { KindBdg } from "components/sections/agents/refUi";
import { Callout, RefCard } from "components/sections/assistants/ui";
import { tableSx } from "components/sections/agents/refUi";
import type { AgentDetail } from "services/api/agents";

export interface AgentOverviewProps {
  agent: AgentDetail;
}

const Kv = ({ rows }: { rows: Array<[string, string]> }): JSX.Element => (
  <Box sx={{ display: "grid", gridTemplateColumns: "auto 1fr", gap: "6px 14px", fontSize: 14 }}>
    {rows.map(([k, v]) => (
      <Box key={k} sx={{ display: "contents" }}>
        <Box sx={{ color: "text.secondary" }}>{k}</Box>
        <span>{v}</span>
      </Box>
    ))}
  </Box>
);

const H3 = ({ children }: { children: string }): JSX.Element => (
  <Typography component="h3" sx={{ fontSize: 16, fontWeight: 600 }}>{children}</Typography>
);

const AgentOverview = ({ agent }: AgentOverviewProps): JSX.Element => (
  <Box sx={{ display: "flex", gap: "24px", alignItems: "flex-start", flexWrap: "wrap" }}>
    <Stack sx={{ flex: "999 1 520px", minWidth: 0, gap: "16px" }}>
      <RefCard>
        <H3>What it does</H3>
        <Typography sx={{ m: 0 }}>{agent.desc}</Typography>
      </RefCard>
      <RefCard>
        <H3>Plan</H3>
        <Box component="ol" sx={{ display: "flex", flexDirection: "column", gap: 1, m: 0, pl: "20px" }}>
          {agent.plan.map((s) => (
            <li key={s.title}>
              <Box sx={{ display: "flex", alignItems: "center", gap: "10px", flexWrap: "wrap" }}>
                <Box sx={{ flex: 1, minWidth: 200 }}>{s.title}</Box>
                <KindBdg kind={s.kind} />
                <Box sx={{ width: 170, fontSize: 12, color: "text.secondary" }}>{s.tool}</Box>
              </Box>
            </li>
          ))}
        </Box>
        <Typography sx={{ fontSize: 12, color: "var(--color-text3)" }}>
          Change steps stop for approval{agent.level >= 3 ? " unless they are in the approved plan and low-risk" : ""}.
        </Typography>
      </RefCard>
      <RefCard>
        <H3>Tools and access</H3>
        <Box sx={tableSx}>
          <table>
            <thead>
              <tr>
                <th scope="col">System</th>
                <th scope="col">Can</th>
                <th scope="col">Needs approval</th>
              </tr>
            </thead>
            <tbody>
              {agent.tools.map((t) => (
                <tr key={t.system}>
                  <th scope="row">{t.system}</th>
                  <td>{t.action}</td>
                  <td>{t.permitted}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </Box>
      </RefCard>
    </Stack>
    <Stack sx={{ flex: "1 1 320px", minWidth: 0, gap: "16px" }}>
      <RefCard outlined={false}>
        <H3>Limits per run</H3>
        <Kv
          rows={[
            ["Steps", String(agent.limits.maxSteps)],
            ["Time", `${String(agent.limits.maxMinutes)} min`],
            ["Cost", `₹ ${String(agent.limits.maxCostINR)}`],
            ["Records", agent.limits.maxRecords > 0 ? agent.limits.maxRecords.toLocaleString("en-IN") : "-"],
            ["Runs as", agent.ownerName],
          ]}
        />
      </RefCard>
      <RefCard outlined={false}>
        <H3>Track record</H3>
        <Kv
          rows={[
            ["Runs", String(agent.runs)],
            ["Finished cleanly", agent.runs > 0 ? `${String(agent.ok)}%` : "-"],
            ["Time saved", agent.savedText],
          ]}
        />
      </RefCard>
      <Callout icon="material-symbols:lock-outline">
        It can never release payments, disconnect consumers, delete records, email outside the organisation or touch grid systems.
      </Callout>
    </Stack>
  </Box>
);

export default AgentOverview;
