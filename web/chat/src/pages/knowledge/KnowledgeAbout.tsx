import { Icon } from "@iconify/react";
import Box from "@mui/material/Box";
import Paper from "@mui/material/Paper";
import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";
import { cardOutlineSx, cardSx } from "components/common/refTable";
import AvatarBubble from "components/common/AvatarBubble";
import StatusChip from "components/common/StatusChip";
import type { KnowledgeSource } from "services/api/knowledge";
import type { UserRef } from "services/api/types";

export interface KnowledgeAboutProps {
  sensitivity: "internal" | "restricted";
  sources: KnowledgeSource[];
  owner: UserRef | undefined;
  editors: UserRef[];
  currentUserId: string;
  usedBy: string[];
}

const card = cardOutlineSx;
const filled = cardSx;
const h3 = { fontSize: 16, fontWeight: 600, lineHeight: 1.25 } as const;

const Person = ({ u, role, me }: { u: UserRef; role: string; me: boolean }): JSX.Element => (
  <Stack direction="row" spacing={1.5} sx={{ alignItems: "center" }}>
    <AvatarBubble name={u.name} size={28} bg={u.colorBg ?? "var(--color-primary-l)"} fg={u.colorFg ?? "var(--color-primary-t)"} />
    <Typography sx={{ flex: 1, fontSize: 13 }}>{u.name}{me ? " (you)" : ""}</Typography>
    <StatusChip tone={role === "Owner" ? "pri" : "review"} label={role} />
  </Stack>
);

const KnowledgeAbout = ({ sensitivity, sources, owner, editors, currentUserId, usedBy }: KnowledgeAboutProps): JSX.Element => (
  <Box sx={{ display: "grid", gap: "24px", gridTemplateColumns: { xs: "1fr", md: "minmax(0, 999fr) minmax(320px, 1fr)" }, alignItems: "start" }}>
    <Stack spacing="14px">
      <Paper elevation={0} sx={card}>
        <Typography sx={{ ...h3, mb: "10px" }}>Where documents come from</Typography>
        <Stack spacing="10px">
          {sources.map((s) => (
            <Stack key={s.name} direction="row" spacing={1.5} sx={{ alignItems: "center" }}>
              <Icon icon={s.icon} width={18} />
              <Typography sx={{ flex: 1, fontSize: 13 }}><b>{s.name}</b> · {s.path}</Typography>
              <Typography variant="caption" sx={{ color: "text.secondary" }}>{s.schedule}</Typography>
            </Stack>
          ))}
          <Typography variant="caption" sx={{ color: "var(--color-text3)" }}>
            Synced sources update on their own. To change them, ask IT.
          </Typography>
        </Stack>
      </Paper>
      <Paper elevation={0} sx={card}>
        <Typography sx={{ ...h3, mb: "10px" }}>People</Typography>
        <Stack spacing="10px">
          {owner !== undefined && <Person u={owner} role="Owner" me={owner.id === currentUserId} />}
          {editors.map((e) => <Person key={e.id} u={e} role="Editor" me={e.id === currentUserId} />)}
        </Stack>
      </Paper>
    </Stack>
    <Stack spacing="14px">
      <Paper elevation={0} sx={filled}>
        <Typography sx={{ ...h3, mb: "10px" }}>Used by assistants</Typography>
        {usedBy.length === 0 ? (
          <Typography variant="body2" sx={{ color: "text.secondary" }}>None yet.</Typography>
        ) : (
          <Stack spacing={1}>
            {usedBy.map((u) => (
              <Stack key={u} direction="row" spacing={1} sx={{ alignItems: "center" }}>
                <Icon icon="material-symbols:auto-awesome-outline-rounded" width={16} />
                <Typography sx={{ fontSize: 13 }}>{u}</Typography>
              </Stack>
            ))}
          </Stack>
        )}
      </Paper>
      <Paper elevation={0} sx={filled}>
        <Typography sx={{ ...h3, mb: "10px" }}>Sensitivity</Typography>
        <StatusChip tone={sensitivity === "restricted" ? "err" : "neutral"} label={sensitivity === "restricted" ? "Restricted" : "Internal"} />
        <Typography variant="caption" sx={{ display: "block", mt: "10px", color: "text.secondary" }}>
          People only find passages they&apos;re allowed to open.
        </Typography>
      </Paper>
    </Stack>
  </Box>
);

export default KnowledgeAbout;
