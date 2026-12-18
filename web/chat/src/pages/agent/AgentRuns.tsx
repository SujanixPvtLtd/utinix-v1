import { useNavigate } from "react-router";
import Box from "@mui/material/Box";
import { Bdg } from "components/sections/assistants/ui";
import { RunPill, tableSx } from "components/sections/agents/refUi";
import { paths } from "routes/paths";
import type { RunSummary } from "services/api/agents";

const AgentRuns = ({ runs }: { runs: RunSummary[] }): JSX.Element => {
  const navigate = useNavigate();
  return (
    <Box sx={tableSx}>
      <table>
        <thead>
          <tr>
            {[["Run", "22%"], ["Started", "22%"], ["By", "20%"], ["Cost", "18%"], ["Status", "18%"]].map(([h, w]) => (
              <th key={h} scope="col" style={{ width: w }}>{h}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {runs.map((r) => (
            <tr key={r.id} className="click" onClick={() => void navigate(paths.run(r.id))}>
              <th scope="row">
                {r.id.toUpperCase()} {r.test && <Bdg>Test</Bdg>}
              </th>
              <td style={{ fontSize: 13 }}>{r.startedAt}</td>
              <td style={{ fontSize: 13 }}>{r.by}</td>
              <td style={{ fontSize: 13 }}>₹ {r.costINR}</td>
              <td><RunPill status={r.status} /></td>
            </tr>
          ))}
          {runs.length === 0 && (
            <tr>
              <td colSpan={5} style={{ color: "var(--color-text2)" }}>No runs yet. Try a test run on sample data.</td>
            </tr>
          )}
        </tbody>
      </table>
    </Box>
  );
};

export default AgentRuns;
