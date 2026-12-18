import { Box, MenuItem, Select, Stack, Typography } from "@mui/material";
import { Icon } from "@iconify/react";
import { useState } from "react";
import { Link } from "react-router";
import useSWR from "swr";
import StrokeIcon from "components/common/StrokeIcon";
import { Badge, SearchPill, Segmented } from "components/sections/chat/list/ListParts";
import { paths } from "routes/paths";
import type { Assistant, UseCase, UseCaseKind, UseCasePage } from "services/api/types";

type Kind = "All" | UseCaseKind;
const KINDS: Array<[Kind, string]> = [
  ["All", "All"],
  ["Automate", "Automate"],
  ["Assist", "Assist"],
  ["New", "New"],
];
const KIND_TONE: Record<UseCaseKind, { bgcolor: string; color: string }> = {
  Automate: { bgcolor: "var(--color-ok-l)", color: "var(--color-ok-t)" },
  Assist: { bgcolor: "var(--color-secondary-l)", color: "var(--color-secondary-t)" },
  New: { bgcolor: "var(--color-primary-l)", color: "var(--color-primary-t)" },
};

const Card = ({ c, assistant }: { c: UseCase; assistant: Pick<Assistant, "name" | "icon"> | undefined }): JSX.Element => (
  <Box
    component={Link}
    to={paths.chat(c.id)}
    sx={{
      display: "flex",
      flexDirection: "column",
      gap: "8px",
      p: "18px",
      borderRadius: "14px",
      bgcolor: "var(--color-surface)",
      border: "1px solid var(--color-line)",
      color: "var(--color-text)",
      textDecoration: "none",
      "&:hover": { borderColor: "var(--color-line2)" },
    }}
  >
    <Box sx={{ display: "flex", alignItems: "center", gap: "6px", flexWrap: "wrap" }}>
      <Badge sx={KIND_TONE[c.kind]}>{c.kind}</Badge>
      <Box component="span" sx={{ fontSize: 12, color: "var(--color-text2)", flex: 1, minWidth: 0 }}>
        {c.activity}
      </Box>
      <Box component="span" sx={{ fontSize: 12, color: "var(--color-text3)" }}>
        #{c.n}
      </Box>
    </Box>
    <Box component="b" sx={{ fontSize: 15, lineHeight: 1.3 }}>
      {c.title}
    </Box>
    <Box component="span" sx={{ fontSize: 13, color: "var(--color-text2)", flex: 1, lineHeight: 1.5 }}>
      {c.summary}
    </Box>
    <Box sx={{ display: "flex", alignItems: "center", gap: "6px", fontSize: 12 }}>
      {assistant ? (
        <>
          <Icon icon={assistant.icon ?? "material-symbols:smart-toy-outline-rounded"} width={14} />
          <span>{assistant.name}</span>
        </>
      ) : (
        <>
          <StrokeIcon name="sparkle" size="xs" />
          <span>General assistant</span>
        </>
      )}
      <Box sx={{ flex: 1 }} />
      <Box component="span" sx={{ color: "var(--color-primary)", display: "inline-flex", alignItems: "center", gap: "6px" }}>
        Open demo <StrokeIcon name="right" size="xs" />
      </Box>
    </Box>
  </Box>
);

const UseCasesPage = (): JSX.Element => {
  const [q, setQ] = useState("");
  const [kind, setKind] = useState<Kind>("All");
  const [dept, setDept] = useState("");
  const params = new URLSearchParams();
  if (q) params.set("q", q);
  if (kind !== "All") params.set("kind", kind);
  if (dept) params.set("dept", dept);
  const { data } = useSWR<UseCasePage>(`/usecases${params.size > 0 ? `?${params.toString()}` : ""}`);
  const { data: assistants } = useSWR<{ items: Assistant[] }>("/assistants?scope=all");
  const items = data?.items ?? [];
  const depts = data?.departments ?? [];

  const stat = (label: string, value: number | undefined): JSX.Element => (
    <Box sx={{ borderRadius: "12px", bgcolor: "var(--color-bg2)", p: "12px 14px" }}>
      <Box sx={{ fontSize: 12, color: "var(--color-text2)" }}>{label}</Box>
      <Box sx={{ fontSize: 22, fontWeight: 700, lineHeight: 1.2 }}>{value ?? 0}</Box>
    </Box>
  );

  return (
    <Box sx={{ px: { xs: 2.25, md: 5 }, pt: { xs: 3, md: 4 }, pb: 7, maxWidth: 1280, mx: "auto", display: "flex", flexDirection: "column", gap: 3 }}>
      <Box>
        <Typography variant="h1" sx={{ fontSize: 30, fontWeight: 700, lineHeight: 1.25 }}>
          Use-case demos
        </Typography>
        <Typography sx={{ mt: "6px", color: "var(--color-text2)", fontSize: 15 }}>
          A ready conversation for each of the {data?.total ?? 0} use cases on the Utinix website, across {depts.length} departments. Open one,
          then ask a follow-up to carry on the demo.
        </Typography>
      </Box>

      <Box sx={{ display: "grid", gap: "10px", gridTemplateColumns: "repeat(auto-fit, minmax(140px, 1fr))" }}>
        {stat("Use cases", data?.total)}
        {stat("Automate", data?.byKind.Automate)}
        {stat("Assist", data?.byKind.Assist)}
        {stat("Something new", data?.byKind.New)}
        {stat("Assistants used", data?.assistantsUsed)}
      </Box>

      <Stack direction="row" spacing={1.25} sx={{ flexWrap: "wrap", alignItems: "center" }} useFlexGap>
        <SearchPill value={q} onChange={setQ} placeholder="Search use cases, departments or assistants" label="Search use cases" />
        <Segmented value={kind} items={KINDS} onChange={setKind} label="Kind" />
        <Select
          size="small"
          displayEmpty
          value={dept}
          onChange={(e) => {
            setDept(e.target.value);
          }}
          inputProps={{ "aria-label": "Department" }}
          sx={{ minWidth: 180, height: 40, borderRadius: "8px", fontSize: 14, bgcolor: "var(--color-surface)" }}
        >
          <MenuItem value="">All departments</MenuItem>
          {depts.map((d) => (
            <MenuItem key={d.id} value={d.id}>
              {d.name}
            </MenuItem>
          ))}
        </Select>
      </Stack>

      {items.length === 0 ? (
        <Box sx={{ p: "48px 20px", textAlign: "center", color: "var(--color-text2)" }}>No use cases match.</Box>
      ) : (
        depts
          .filter((d) => items.some((c) => c.dept === d.id))
          .map((d) => {
            const list = items.filter((c) => c.dept === d.id);
            return (
              <Stack key={d.id} component="section" spacing="10px">
                <Box sx={{ display: "flex", alignItems: "center", gap: "10px" }}>
                  <Typography component="h2" sx={{ fontSize: 18, fontWeight: 700, flex: 1, lineHeight: 1.25 }}>
                    {d.name}
                  </Typography>
                  <Box component="span" sx={{ fontSize: 12, color: "var(--color-text2)" }}>
                    {list.length} use cases
                  </Box>
                </Box>
                <Box sx={{ display: "grid", gap: 2, gridTemplateColumns: { xs: "minmax(0,1fr)", sm: "repeat(2, minmax(0,1fr))", md: "repeat(3, minmax(0,1fr))" } }}>
                  {list.map((c) => (
                    <Card key={c.id} c={c} assistant={assistants?.items.find((a) => a.id === c.assistantId)} />
                  ))}
                </Box>
              </Stack>
            );
          })
      )}
    </Box>
  );
};

export default UseCasesPage;
