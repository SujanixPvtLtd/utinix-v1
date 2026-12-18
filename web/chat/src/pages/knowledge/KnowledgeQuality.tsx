import { Icon } from "@iconify/react";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Paper from "@mui/material/Paper";
import Stack from "@mui/material/Stack";
import Table from "@mui/material/Table";
import TableBody from "@mui/material/TableBody";
import TableCell from "@mui/material/TableCell";
import TableHead from "@mui/material/TableHead";
import TableRow from "@mui/material/TableRow";
import Typography from "@mui/material/Typography";
import { tableFrameSx } from "components/common/refTable";
import type { KnowledgeDocItem } from "services/api/knowledge";

export interface KnowledgeQualityProps {
  pagesCleanPct: number;
  tablesPct: number;
  docs: KnowledgeDocItem[];
  canEdit: boolean;
  onReplace: (doc: KnowledgeDocItem) => void;
}

const Kpi = ({ tone, icon, value, label }: { tone: "ok" | "secondary" | "warn"; icon: string; value: string; label: string }): JSX.Element => (
  <Paper elevation={0} sx={{ p: "18px", borderRadius: "14px", bgcolor: "var(--color-bg2)" }}>
    <Stack direction="row" spacing={1.75} sx={{ alignItems: "center" }}>
      <Box sx={{ width: 44, height: 44, borderRadius: "50%", display: "flex", alignItems: "center", justifyContent: "center", bgcolor: `var(--color-${tone}-l)`, color: `var(--color-${tone}-t)` }}>
        <Icon icon={icon} width={20} />
      </Box>
      <Box>
        <Typography sx={{ fontSize: 24, fontWeight: 700, lineHeight: 1.2 }}>{value}</Typography>
        <Typography variant="caption" sx={{ color: "text.secondary" }}>{label}</Typography>
      </Box>
    </Stack>
  </Paper>
);

const KnowledgeQuality = ({ pagesCleanPct, tablesPct, docs, canEdit, onReplace }: KnowledgeQualityProps): JSX.Element => {
  const low = docs.filter((d) => d.status !== "processing" && ((d.quality ?? 100) < 95 || (d.status === "live" && d.reason !== undefined && d.reason.startsWith("p"))));
  return (
    <Stack spacing={3}>
      <Typography sx={{ color: "text.secondary", m: 0 }}>
        Lens reads every document as it&apos;s added. This shows how cleanly it could read them, so you can replace poor scans.
      </Typography>
      <Box sx={{ display: "grid", gap: "16px", gridTemplateColumns: { xs: "1fr", md: "repeat(3, 1fr)" } }}>
        <Kpi tone="ok" icon="material-symbols:check-rounded" value={`${String(pagesCleanPct)}%`} label="Pages read cleanly" />
        <Kpi tone="secondary" icon="material-symbols:check-rounded" value={`${String(tablesPct)}%`} label="Tables recovered" />
        <Kpi tone={low.length > 0 ? "warn" : "ok"} icon={low.length > 0 ? "material-symbols:error-outline-rounded" : "material-symbols:check-rounded"} value={String(low.length)} label="Documents to look at" />
      </Box>
      {low.length > 0 && (
        <Box sx={tableFrameSx}>
          <Table size="small">
            <TableHead>
              <TableRow>
                <TableCell sx={{ width: "40%" }}>Document</TableCell>
                <TableCell>Problem</TableCell>
                <TableCell align="right"><span style={{ position: "absolute", left: -9999 }}>Actions</span></TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {low.map((d) => (
                <TableRow key={d.id}>
                  <TableCell><Stack direction="row" spacing="10px" sx={{ alignItems: "center" }}><Box sx={{ width: 30, height: 30, borderRadius: "8px", display: "inline-flex", alignItems: "center", justifyContent: "center", fontSize: 9.5, fontWeight: 700, flexShrink: 0, bgcolor: "var(--color-primary-l)", color: "var(--color-primary-t)" }}>{d.type ?? "PDF"}</Box><span>{d.name}</span></Stack></TableCell>
                  <TableCell sx={{ fontSize: 13 }}>{d.reason ?? "Some pages hard to read"}</TableCell>
                  <TableCell align="right">
                    {canEdit && (
                      <Button size="small" variant="outlined" color="inherit" sx={{ height: 32, fontSize: 13, borderColor: "var(--color-line)", fontWeight: 500 }} onClick={() => { onReplace(d); }} startIcon={<Icon icon="material-symbols:upload-rounded" width={16} />}>
                        Upload a better scan
                      </Button>
                    )}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </Box>
      )}
    </Stack>
  );
};

export default KnowledgeQuality;
