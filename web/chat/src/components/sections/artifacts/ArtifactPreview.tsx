import { useState } from "react";
import Box from "@mui/material/Box";
import Stack from "@mui/material/Stack";
import Table from "@mui/material/Table";
import TableBody from "@mui/material/TableBody";
import TableCell from "@mui/material/TableCell";
import TableHead from "@mui/material/TableHead";
import TableRow from "@mui/material/TableRow";
import TextField from "@mui/material/TextField";
import Typography from "@mui/material/Typography";
import type { ArtifactPreviewBlock } from "services/api/artifacts";

const Calculator = (): JSX.Element => {
  const [v, setV] = useState({ billed: "1840", collected: "1652", arrears: "214", target: "98" });
  const n = (s: string): number => Number.parseFloat(s) || 0;
  const eff = n(v.billed) === 0 ? 0 : ((n(v.collected) + n(v.arrears)) / n(v.billed)) * 100;
  const gap = n(v.target) - eff;
  const field = (key: keyof typeof v, label: string): JSX.Element => (
    <TextField
      size="small"
      type="number"
      label={label}
      value={v[key]}
      onChange={(e) => { setV((s) => ({ ...s, [key]: e.target.value })); }}
    />
  );
  return (
    <Stack spacing={2.5} sx={{ maxWidth: 560 }}>
      <Typography variant="body2" sx={{ color: "text.secondary" }}>Enter the month&apos;s figures in INR lakh.</Typography>
      <Box sx={{ display: "grid", gap: 2, gridTemplateColumns: "1fr 1fr" }}>
        {field("billed", "Current demand billed")}
        {field("collected", "Current demand collected")}
        {field("arrears", "Arrears collected")}
        {field("target", "Target efficiency (%)")}
      </Box>
      <Stack direction="row" spacing={4} sx={{ p: 2, borderRadius: 2, bgcolor: "var(--color-bg2)" }}>
        <Box>
          <Typography variant="caption" sx={{ color: "text.secondary" }}>Collection efficiency</Typography>
          <Typography sx={{ fontSize: 28, fontWeight: 700 }}>{eff.toFixed(1)}%</Typography>
        </Box>
        <Box>
          <Typography variant="caption" sx={{ color: "text.secondary" }}>Gap to target</Typography>
          <Typography sx={{ fontSize: 28, fontWeight: 700 }}>{gap > 0 ? `${gap.toFixed(1)} pts` : "On target"}</Typography>
        </Box>
      </Stack>
      <Typography variant="caption" sx={{ color: "text.secondary" }}>
        Efficiency = (current collected + arrears collected) / current demand billed.
      </Typography>
    </Stack>
  );
};

const Block = ({ b }: { b: ArtifactPreviewBlock }): JSX.Element => {
  switch (b.type) {
    case "eyebrow":
      return <Typography sx={{ fontSize: 11, letterSpacing: "0.08em", textTransform: "uppercase", color: "primary.main", fontWeight: 600, lineHeight: 1.65 }}>{b.text}</Typography>;
    case "title":
      return <Typography component="h2" sx={{ fontSize: 24, fontWeight: 700, lineHeight: 1.25, my: "6px" }}>{b.text}</Typography>;
    case "meta":
      return <Typography variant="body2" sx={{ color: "text.secondary", pb: 1.5, borderBottom: "1px solid var(--color-line)" }}>{b.text}</Typography>;
    case "heading":
      return <Typography component="h3" sx={{ fontSize: 16, fontWeight: 700, lineHeight: 1.25, pt: 1.25 }}>{b.text}</Typography>;
    case "paragraph":
      return <Typography sx={{ fontSize: 14.5, lineHeight: 1.65 }}>{b.text}</Typography>;
    case "list":
      return (
        <Box component={b.ordered === true ? "ol" : "ul"} sx={{ m: 0, pl: 3, lineHeight: 1.7 }}>
          {b.items.map((it) => <li key={it}>{it}</li>)}
        </Box>
      );
    case "kpis":
      return (
        <Box sx={{ display: "grid", gap: 1.5, gridTemplateColumns: "repeat(3, 1fr)" }}>
          {b.items.map((k) => (
            <Box key={k.label} sx={{ p: 1.5, borderRadius: 2, bgcolor: "var(--color-bg2)" }}>
              <Typography variant="caption" sx={{ color: "text.secondary" }}>{k.label}</Typography>
              <Typography sx={{ fontSize: 22, fontWeight: 700 }}>{k.value}</Typography>
            </Box>
          ))}
        </Box>
      );
    case "bars":
      return (
        <Stack spacing={1}>
          {b.items.map((r) => (
            <Stack key={r.label} direction="row" spacing={1.5} sx={{ alignItems: "center" }}>
              <Typography variant="body2" sx={{ width: 86 }}>{r.label}</Typography>
              <Box sx={{ height: 10, width: `${String(r.value * 0.55)}%`, borderRadius: 1, bgcolor: r.highlight === true ? "var(--color-primary)" : "var(--color-line2)" }} />
              <Typography variant="body2">{r.display}</Typography>
            </Stack>
          ))}
        </Stack>
      );
    case "columns": {
      const min = Math.min(...b.items.map((i) => i.value)) - 3;
      return (
        <Stack direction="row" spacing={1.75} sx={{ alignItems: "flex-end", height: 190, pt: 1, borderBottom: "1px solid var(--color-line)" }}>
          {b.items.map((c) => (
            <Stack key={c.label} sx={{ flex: 1, alignItems: "center", justifyContent: "flex-end", height: "100%" }} spacing={0.75}>
              <Typography variant="caption" sx={{ fontWeight: 700 }}>{c.display}</Typography>
              <Box sx={{ width: "100%", maxWidth: 48, height: (c.value - min) * 24, borderRadius: "4px 4px 0 0", bgcolor: c.highlight === true ? "var(--color-primary)" : "var(--color-secondary-m, #c8a77a)" }} />
              <Typography variant="caption" sx={{ color: "text.secondary" }}>{c.label}</Typography>
            </Stack>
          ))}
        </Stack>
      );
    }
    case "flow":
      return (
        <Stack direction="row" useFlexGap spacing={1.25} sx={{ flexWrap: "wrap", alignItems: "center", py: 1.5 }}>
          {b.steps.map((s, i) => (
            <Stack key={s} direction="row" spacing={1.25} sx={{ alignItems: "center" }}>
              <Box
                sx={{
                  px: 1.75, py: 1.25, borderRadius: 2.5, fontSize: 13, fontWeight: 500,
                  bgcolor: i === b.highlight ? "var(--color-primary)" : "var(--color-bg2)",
                  color: i === b.highlight ? "var(--color-on-primary, #fff)" : "var(--color-text)",
                }}
              >
                {i + 1}. {s}
              </Box>
              {i < b.steps.length - 1 && <Typography sx={{ color: "text.secondary" }}>-&gt;</Typography>}
            </Stack>
          ))}
        </Stack>
      );
    case "table":
      return (
        <Table size="small">
          <TableHead>
            <TableRow>{b.head.map((h) => <TableCell key={h} sx={{ fontWeight: 700 }}>{h}</TableCell>)}</TableRow>
          </TableHead>
          <TableBody>
            {b.rows.map((r) => (
              <TableRow key={r.join("|")}>
                {r.map((c, i) => <TableCell key={i} sx={{ fontWeight: i === 0 ? 600 : 400 }}>{c}</TableCell>)}
              </TableRow>
            ))}
          </TableBody>
        </Table>
      );
    case "calculator":
      return <Calculator />;
  }
};

const ArtifactPreview = ({ blocks, versionLabel }: { blocks: ArtifactPreviewBlock[]; versionLabel?: string }): JSX.Element => (
  <Stack spacing={2} sx={{ maxWidth: 760 }}>
    {blocks.map((b, i) => <Block key={i} b={b} />)}
    {versionLabel !== undefined && (
      <Typography variant="caption" sx={{ color: "text.secondary" }}>{versionLabel}</Typography>
    )}
  </Stack>
);

export default ArtifactPreview;
