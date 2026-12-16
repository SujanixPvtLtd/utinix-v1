import { useState } from "react";
import { Link as RouterLink, useParams } from "react-router";
import useSWR from "swr";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Paper from "@mui/material/Paper";
import Skeleton from "@mui/material/Skeleton";
import Stack from "@mui/material/Stack";
import Table from "@mui/material/Table";
import TableBody from "@mui/material/TableBody";
import TableCell from "@mui/material/TableCell";
import TableHead from "@mui/material/TableHead";
import TableRow from "@mui/material/TableRow";
import { Icon } from "@iconify/react";
import PageHeader from "components/common/PageHeader";
import StatusChip from "components/common/StatusChip";
import Tabs from "components/common/Tabs";
import AgentCard, { type AgentCardData } from "components/sections/agents/AgentCard";

interface AgentRunSummary {
  id: string;
  agentName: string;
  status: "running" | "waitingForYou" | "completed" | "stopped" | "failed";
  startedAt: string;
  by: string;
}

const AgentsPage = (): JSX.Element => {
  const { view } = useParams<{ view?: string }>();
  const [tab, setTab] = useState<string>(view === "runs" ? "runs" : "gallery");
  const { data: agentsData, isLoading: agentsLoading } = useSWR<{ items: AgentCardData[] }>(
    tab === "gallery" ? "/agents" : null,
  );
  const { data: runsData } = useSWR<{ items: AgentRunSummary[] }>(
    tab === "runs" ? "/agents?view=runs" : null,
  );

  return (
    <Box sx={{ px: { xs: 2.5, md: 5 }, py: { xs: 3, md: 4 }, maxWidth: 1280, mx: "auto" }}>
      <PageHeader
        title="Agents"
        description="Repeatable workflows. Pick a level, set limits, review each run."
        actions={
          <Button
            variant="contained"
            component={RouterLink}
            to="/agents/new"
            startIcon={<Icon icon="material-symbols:add-rounded" width={18} />}
          >
            New agent
          </Button>
        }
      />
      <Tabs
        value={tab}
        onChange={setTab}
        items={[
          { value: "gallery", label: "Gallery" },
          { value: "runs", label: "Recent runs" },
        ]}
      />

      {tab === "gallery" && (
        <Box
          sx={{
            mt: 3,
            display: "grid",
            gap: 2,
            gridTemplateColumns: { xs: "1fr", sm: "repeat(2, 1fr)", md: "repeat(3, 1fr)" },
          }}
        >
          {agentsLoading && Array.from({ length: 6 }).map((_, i) => (
            <Skeleton key={i} variant="rounded" height={160} />
          ))}
          {!agentsLoading && (agentsData?.items ?? []).map((a) => (
            <AgentCard key={a.id} a={a} />
          ))}
        </Box>
      )}

      {tab === "runs" && (
        <Paper elevation={0} sx={{ mt: 3, borderRadius: 3, border: "1px solid var(--color-line)", overflow: "hidden" }}>
          <Table size="small">
            <TableHead>
              <TableRow>
                <TableCell>Agent</TableCell>
                <TableCell>Status</TableCell>
                <TableCell>Started</TableCell>
                <TableCell>By</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {(runsData?.items ?? []).map((r) => (
                <TableRow
                  key={r.id}
                  hover
                  component={RouterLink}
                  to={`/run/${r.id}`}
                  sx={{ cursor: "pointer", textDecoration: "none" }}
                >
                  <TableCell>{r.agentName}</TableCell>
                  <TableCell>
                    <StatusChip
                      tone={
                        r.status === "completed" ? "ok" :
                        r.status === "failed" ? "err" :
                        r.status === "waitingForYou" ? "warn" :
                        r.status === "stopped" ? "neutral" : "processing"
                      }
                      label={r.status === "waitingForYou" ? "Waiting for you" : r.status}
                    />
                  </TableCell>
                  <TableCell>{r.startedAt}</TableCell>
                  <TableCell>{r.by}</TableCell>
                </TableRow>
              ))}
              {(runsData?.items ?? []).length === 0 && (
                <TableRow>
                  <TableCell colSpan={4}>
                    <Stack alignItems="center" sx={{ py: 4, color: "text.secondary" }}>
                      <Icon icon="material-symbols:play-circle-outline-rounded" width={40} />
                      <Box sx={{ mt: 1 }}>No runs yet.</Box>
                    </Stack>
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </Paper>
      )}
    </Box>
  );
};

export default AgentsPage;
