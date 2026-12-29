// AI gateway › Overview (/gateway/overview), on the real gateway log (Conduit).
// Data: GET /admin/v1/gateway/overview (last 24 h), /usage by hour (last 24 h) and by department
// (this month), /routing. Counts, tokens, latency and cost only (I-1).
import type { ListItem } from "../../api/types/common";
import {
  count,
  daysAgo,
  inr,
  monthStart,
  ms,
  pct,
  tokens,
  useGatewayOverview,
  useGatewayRouting,
  useGatewayUsage,
  type GatewayOverview,
} from "../../api/live/gateway";
import { BarChart, Breakdown, Columns, ItemList, Loadable, PageHeader, Panel, Section, Split, StatGrid, StatusChip, Text } from "../../components";

const slowestP95 = (d: GatewayOverview): number | null =>
  d.by_alias.reduce<number | null>((max, a) => (a.p95_latency_ms !== null && (max === null || a.p95_latency_ms > max) ? a.p95_latency_ms : max), null);

function attention(d: GatewayOverview): ListItem[] {
  const items: ListItem[] = [];
  if (d.failed > 0) items.push({ label: `${count(d.failed)} model calls failed`, note: "Timeouts, overload or a model server down. See the request log.", health: "err" });
  if (d.refused > 0) items.push({ label: `${count(d.refused)} requests refused`, note: "Stopped by a limit or a policy before a model ran.", health: "warn" });
  if (d.outside_requests > 0) items.push({ label: `${count(d.outside_requests)} requests sent outside`, note: "Answered by an outside provider (ADR 0030).", health: "warn" });
  for (const a of d.by_alias) if (a.p95_latency_ms !== null && a.p95_latency_ms > 3000) items.push({ label: `${a.alias} p95 above 3 s`, note: `p95 ${ms(a.p95_latency_ms)} over ${count(a.requests)} calls.`, health: "warn" });
  return items.length > 0 ? items : [{ label: "Nothing needs attention", note: "No failures, refusals or slow models in the last 24 hours.", health: "ok" }];
}

export default function GatewayOverviewPage() {
  const overview = useGatewayOverview(24);
  const byHour = useGatewayUsage("hour", daysAgo(1));
  const byDept = useGatewayUsage("department", monthStart());
  const routing = useGatewayRouting();
  return (
    <Section>
      <PageHeader
        title={"AI gateway"}
        subtitle={"Every assistant and app calls one endpoint. Conduit picks the model, checks who is asking, applies limits and records the cost."}
        actions={
          routing.data ? (
            <StatusChip label={routing.data.claude_enabled ? "Outside models on (Claude)" : "No outside AI providers"} tone={routing.data.claude_enabled ? "warn" : "ok"} />
          ) : null
        }
      />
      <Loadable query={overview}>
        {(d) => {
          const promptTokens = d.by_alias.reduce((n, a) => n + a.prompt_tokens, 0);
          const outputTokens = d.by_alias.reduce((n, a) => n + a.completion_tokens, 0);
          const allTokens = promptTokens + outputTokens;
          const p95 = slowestP95(d);
          return (
            <>
              <StatGrid
                stats={[
                  { label: "Requests, last 24 h", value: count(d.requests), tone: "pri", note: `${count(d.outside_requests)} sent outside` },
                  { label: "Tokens, last 24 h", value: tokens(allTokens), tone: "sec", note: `${String(pct(promptTokens, allTokens))}% input, ${String(pct(outputTokens, allTokens))}% output` },
                  { label: "Slowest model p95", value: ms(p95), tone: p95 !== null && p95 > 3000 ? "warn" : "ok", note: "Target 3.0 s" },
                  { label: "Failed or refused", value: `${count(d.failed)} / ${count(d.refused)}`, tone: d.failed > 0 ? "err" : "ok", note: `Cost ${inr(d.cost_inr)}` },
                ]}
              />
              <Split>
                <Section dense>
                  <Panel title={"Requests by hour"} aside={<Text muted>{"last 24 h, India time"}</Text>}>
                    <Loadable query={byHour}>
                      {(u) =>
                        u.rows.length > 0 ? (
                          <BarChart series={{ labels: u.rows.map((r) => `${(r.key ?? "").slice(11, 13)}:00`), values: u.rows.map((r) => r.requests), unit: "requests" }} />
                        ) : (
                          <Text muted>{"No requests in the last 24 hours."}</Text>
                        )
                      }
                    </Loadable>
                  </Panel>
                </Section>
                <Section dense>
                  <Panel title={"Model health"} aside={<Text muted>{"p95 latency, last 24 h"}</Text>}>
                    <ItemList
                      items={
                        d.by_alias.length > 0
                          ? d.by_alias.map((a) => ({
                              label: a.alias,
                              note: `${count(a.requests)} calls · first token p95 ${ms(a.p95_first_token_ms)}`,
                              value: ms(a.p95_latency_ms),
                              health: a.p95_latency_ms === null ? "mut" : a.p95_latency_ms > 3000 ? "warn" : "ok",
                            }))
                          : [{ label: "No model calls in the last 24 hours", health: "mut" }]
                      }
                    />
                  </Panel>
                </Section>
              </Split>
              <Columns cols={2}>
                <Panel title={"Usage by department"} aside={<Text muted>{"share of tokens, this month"}</Text>}>
                  <Loadable query={byDept}>
                    {(u) => {
                      const total = u.rows.reduce((n, r) => n + r.prompt_tokens + r.completion_tokens, 0);
                      return u.rows.length > 0 ? (
                        <Breakdown items={u.rows.map((r) => ({ label: r.key ?? "No department", value: `${String(pct(r.prompt_tokens + r.completion_tokens, total))}%`, pct: pct(r.prompt_tokens + r.completion_tokens, total) }))} />
                      ) : (
                        <Text muted>{"No usage this month yet."}</Text>
                      );
                    }}
                  </Loadable>
                </Panel>
                <Panel title={"Needs attention"} aside={<Text muted>{"last 24 h"}</Text>}>
                  <ItemList items={attention(d)} />
                </Panel>
              </Columns>
            </>
          );
        }}
      </Loadable>
    </Section>
  );
}
