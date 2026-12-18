import Box from "@mui/material/Box";
import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";
import { Bdg, IconBox, RefCard } from "components/sections/assistants/ui";

export interface AssistantCardData {
  id: string;
  name: string;
  dept: string;
  icon: string;
  desc: string;
  status: "live" | "pilot" | "private" | "pendingApproval";
  uses?: number;
  staffBuilt?: boolean;
  ownedByMe?: boolean;
  madeByMe?: boolean;
  /** only on GET /assistants?scope=owned */
  ownedStats?: {
    version: number;
    questions: number;
    helpfulPct: number;
    documents: number;
    unanswered: number;
    unpublished: number;
  };
}

export interface AssistantCardProps {
  a: AssistantCardData;
  onOpen?: (a: AssistantCardData) => void;
}

const AssistantCard = ({ a, onOpen }: AssistantCardProps): JSX.Element => (
  <RefCard
    component="button"
    type="button"
    onClick={() => onOpen?.(a)}
    sx={{
      textAlign: "left",
      font: "inherit",
      cursor: "pointer",
      color: "var(--color-text)",
      "&:hover": { bgcolor: "var(--color-bg2)" },
    }}
  >
    <Stack direction="row" spacing={0.5} sx={{ alignItems: "center" }}>
      <IconBox icon={a.icon || "material-symbols:smart-toy-outline-rounded"} tone={a.staffBuilt === true ? "sec" : "pri"} />
      <Box sx={{ flex: 1 }} />
      {a.status === "pilot" && <Bdg tone="warn">Pilot</Bdg>}
      {a.status === "private" && <Bdg>Private</Bdg>}
      {a.status === "pendingApproval" && <Bdg tone="warn">Pending approval</Bdg>}
      {a.staffBuilt === true && <Bdg tone="sec">Built by staff</Bdg>}
      {a.ownedByMe === true && (
        <Bdg tone="pri" icon="material-symbols:key-outline-rounded">
          You own this
        </Bdg>
      )}
    </Stack>
    <Typography sx={{ fontWeight: 700, fontSize: 16 }}>{a.name}</Typography>
    <Typography sx={{ color: "text.secondary", fontSize: 13, flex: 1 }}>{a.desc}</Typography>
    <Typography sx={{ color: "var(--color-text3)", fontSize: 12 }}>
      {a.dept} · {(a.uses ?? 0).toLocaleString("en-IN")} questions this month
    </Typography>
  </RefCard>
);

export default AssistantCard;
