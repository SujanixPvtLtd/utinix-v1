// Overview (/) on the real API: GET /admin/v1/overview (AD-SH-11, KPIs and the request path).
// A figure the person's roles may not read comes back null and shows as "—" with the reason.
import { useQuery } from "@tanstack/react-query";
import { getOverview, type Overview } from "../../api/live/admin";
import type { PipelineStep, Stat } from "../../api/types/common";
import { BarChart, Loadable, PageHeader, Panel, Pipeline, Section, StatGrid, Text } from "../../components";
import { useConsoleAccess } from "../../config/access";

const n = (v: number | null) => (v === null ? "—" : v.toLocaleString("en-IN"));
const needsRequests = "Needs the platform admin, budget owner or auditor role";
const needsShield = "Needs the security admin or auditor role";

function greeting(now: Date) {
  const h = now.getHours();
  return h < 12 ? "Good morning" : h < 17 ? "Good afternoon" : "Good evening";
}

function stats(d: Overview): Stat[] {
  const change = d.questions_change_pct === null ? "" : ` (${d.questions_change_pct >= 0 ? "+" : ""}${String(d.questions_change_pct)}% vs last week)`;
  const p95 = d.first_token_p95_ms === null ? "—" : `${(d.first_token_p95_ms / 1000).toFixed(1)} s`;
  return [
    { label: `Questions today${change}`, value: n(d.questions_today), tone: "pri", ...(d.questions_today === null ? { note: needsRequests } : {}) },
    { label: "Active staff, 30 days", value: n(d.active_staff_30d), tone: "sec", ...(d.active_staff_30d === null ? { note: needsRequests } : {}) },
    { label: "p95 time to first word", value: p95, tone: "ok", ...(d.questions_today === null ? { note: needsRequests } : {}) },
    { label: "Requests blocked by guardrails today", value: n(d.blocked_today), tone: "warn", ...(d.blocked_today === null ? { note: needsShield } : {}) },
  ];
}

const pipeline = (d: Overview): PipelineStep[] => [
  { label: "Shield in", value: n(d.checked_in_today), note: "Checked" },
  { label: "Conduit", value: n(d.questions_today), note: "Routed" },
  { label: "Forge", value: n(d.answered_today), note: "Answered" },
  { label: "Shield out", value: n(d.checked_out_today), note: "Verified" },
];

const dayLabels = (count: number) => Array.from({ length: count }, (_, i) => {
  const back = count - 1 - i;
  return back === 0 ? "Today" : back % 5 === 0 ? `D-${String(back)}` : "";
});

export default function OverviewLive() {
  const { me } = useConsoleAccess();
  const query = useQuery({ queryKey: ["admin.overview"], queryFn: getOverview, refetchInterval: 60_000 });
  const first = me.name.split(/\s+/)[0] ?? "";
  return (
    <Section>
      <Loadable query={query}>
        {(d) => (
          <>
            <PageHeader
              title={`${greeting(new Date())}${first ? `, ${first}` : ""}`}
              subtitle={`Everything running on the Utinix platform today · as of ${new Date(d.as_of).toLocaleTimeString("en-IN", { timeStyle: "short" })}`}
            />
            <StatGrid stats={stats(d)} />
            <Panel title="Every request, today" aside={<Text muted>Each question passes the same path inside your network</Text>}>
              <Pipeline steps={pipeline(d)} />
            </Panel>
            <Panel title="Questions per day" aside={<Text muted>last 30 days</Text>}>
              {d.questions_per_day ? <BarChart series={{ values: d.questions_per_day, labels: dayLabels(d.questions_per_day.length) }} /> : <Text muted>{needsRequests}</Text>}
            </Panel>
          </>
        )}
      </Loadable>
    </Section>
  );
}
