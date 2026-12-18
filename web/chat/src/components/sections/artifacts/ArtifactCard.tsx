import { Link as RouterLink } from "react-router";
import { Icon } from "@iconify/react";
import Box from "@mui/material/Box";
import Paper from "@mui/material/Paper";
import Stack from "@mui/material/Stack";
import StatusChip from "components/common/StatusChip";
import { paths } from "routes/paths";
import { relativeTime } from "lib/relativeTime";
import type { ArtifactType } from "services/api/types";

export type { ArtifactType };

export interface ArtifactCardData {
  id: string;
  type: ArtifactType;
  title: string;
  updatedAt?: string;
  published?: boolean;
  /** First lines of the source, for the Code thumbnail. */
  codePreview?: string;
}

export const artifactTypes: ArtifactType[] = ["Document", "Dashboard", "Code", "Diagram", "App", "Report"];

export const typeIcon: Record<ArtifactType, string> = {
  Document: "material-symbols:description-outline-rounded",
  Dashboard: "material-symbols:bar-chart-rounded",
  Code: "material-symbols:code-rounded",
  Diagram: "material-symbols:layers-outline-rounded",
  App: "material-symbols:bolt-rounded",
  Report: "material-symbols:menu-book-outline-rounded",
};

const thumbBg: Record<ArtifactType, string> = {
  Document: "var(--color-bg2)",
  Dashboard: "var(--color-secondary-l)",
  Code: "#1f1d1d",
  Diagram: "var(--color-ok-l)",
  App: "var(--color-primary-l)",
  Report: "var(--color-bg2)",
};

const CODE_SAMPLE = [
  "-- Arrears ageing by division (amounts in INR)",
  "WITH dues AS (",
  "SELECT c.division,",
  "b.consumer_no,",
  "b.amount_due - coalesce(p.paid, 0) AS outstanding,",
  "current_date - b.due_date AS days_due",
].join("\n");

const Thumb = ({ type, code }: { type: ArtifactType; code?: string | undefined }): JSX.Element => {
  if (type === "Dashboard") {
    return (
      <Stack direction="row" sx={{ alignItems: "flex-end", gap: 1.25, width: "100%", height: "100%", px: "34px", py: "26px" }}>
        {[40, 62, 55, 78, 70, 90].map((h, i) => (
          <Box key={i} sx={{ flex: 1, height: `${String(h)}%`, borderRadius: "3px", bgcolor: i === 5 ? "var(--color-secondary)" : "var(--color-secondary-m, #CAA174)" }} />
        ))}
      </Stack>
    );
  }
  if (type === "Code") {
    return (
      <Box sx={{ alignSelf: "flex-start", width: "100%", px: 2.5, py: 2.25, fontFamily: "ui-monospace, monospace", fontSize: 11.5, lineHeight: 1.7, color: "#C9C6C6", whiteSpace: "pre", overflow: "hidden" }}>
        {(code ?? CODE_SAMPLE).split("\n").slice(0, 6).join("\n")}
      </Box>
    );
  }
  if (type === "Diagram") {
    return (
      <Stack direction="row" sx={{ alignItems: "center", gap: 1, px: 2 }}>
        {["Read", "OCR", "Validate", "Bill"].map((l, i, all) => (
          <Stack key={l} direction="row" sx={{ alignItems: "center", gap: 1 }}>
            <Box sx={{ px: "9px", py: "7px", borderRadius: "6px", fontSize: 11, bgcolor: i === 2 ? "var(--color-ok-t)" : "var(--color-surface)", color: i === 2 ? "var(--color-ok-l)" : "var(--color-text)" }}>{l}</Box>
            {i < all.length - 1 && <Box sx={{ width: 12, height: 2, bgcolor: "var(--color-ok-t)" }} />}
          </Stack>
        ))}
      </Stack>
    );
  }
  if (type === "App") {
    return (
      <Box sx={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 1, width: "70%", height: "100%" }}>
        {[0, 1, 2, 3].map((i) => (
          <Box key={i} sx={{ borderRadius: "6px", bgcolor: i === 2 ? "var(--color-primary)" : "var(--color-surface)" }} />
        ))}
      </Box>
    );
  }
  return (
    <Stack sx={{ width: "62%", height: "100%", p: "14px", gap: 0.75, bgcolor: "var(--color-surface)", borderRadius: "4px 4px 0 0", boxShadow: "var(--shadow-1, 0 1px 2px rgba(0,0,0,.08))" }}>
      <Box sx={{ height: 6, width: "35%", borderRadius: "2px", bgcolor: type === "Report" ? "var(--color-secondary)" : "var(--color-primary)" }} />
      <Box sx={{ height: 8, width: "80%", borderRadius: "2px", bgcolor: "var(--color-text)", opacity: 0.8 }} />
      {["95%", "88%", "70%"].map((w) => (
        <Box key={w} sx={{ height: 5, width: w, borderRadius: "2px", bgcolor: "var(--color-line2)" }} />
      ))}
    </Stack>
  );
};

const ArtifactCard = ({ a }: { a: ArtifactCardData }): JSX.Element => (
  <Paper
    component={RouterLink}
    to={paths.artifact(a.id)}
    elevation={0}
    sx={{
      display: "flex",
      flexDirection: "column",
      borderRadius: "14px",
      border: "1px solid var(--color-line)",
      overflow: "hidden",
      textDecoration: "none",
      color: "var(--color-text)",
      bgcolor: "var(--color-surface)",
      "&:hover": { boxShadow: "var(--shadow-2)", borderColor: "var(--color-line2)" },
    }}
  >
    <Box sx={{ height: 150, display: "flex", alignItems: a.type === "Document" || a.type === "Report" ? "flex-end" : "center", justifyContent: a.type === "Code" ? "flex-start" : "center", overflow: "hidden", boxSizing: "border-box", pt: a.type === "Document" || a.type === "Report" ? 2.5 : 0, p: a.type === "App" ? 2.5 : undefined, bgcolor: thumbBg[a.type] }}>
      <Thumb type={a.type} code={a.codePreview} />
    </Box>
    <Box sx={{ px: 2, py: 1.75 }}>
      <Box component="b" sx={{ display: "block", fontSize: 15, fontWeight: 700, lineHeight: 1.5, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{a.title}</Box>
      <Stack direction="row" sx={{ alignItems: "center", gap: 1.25, mt: 0.5, fontSize: 12, color: "var(--color-text2)", lineHeight: 1.5 }}>
        <Icon icon={typeIcon[a.type]} width={14} />
        <span>{a.type} {"·"} {relativeTime(a.updatedAt)}</span>
        {a.published === true && <StatusChip tone="ok" label="Published" />}
      </Stack>
    </Box>
  </Paper>
);

export default ArtifactCard;
