import { Icon } from "@iconify/react";
import Box from "@mui/material/Box";
import Paper from "@mui/material/Paper";
import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";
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

const card = { p: 2.5, borderRadius: 3, border: "1px solid var(--color-line)", bgcolor: "var(--color-surface)" } as const;

const Person = ({ u, role, me }: { u: UserRef; role: string; me: boolean }): JSX.Element => (
  <Stack direction="row" spacing={1.5} sx={{ alignItems: "center" }}>
    <AvatarBubble name={u.name} size={28} bg={u.colorBg ?? "var(--color-primary-l)"} fg={u.colorFg ?? "var(--color-primary-t)"} />
    <Typography variant="body2" sx={{ flex: 1 }}>{u.name}{me ? " (you)" : ""}</Typography>
    <StatusChip tone={role === "Owner" ? "review" : "neutral"} label={role} />
  </Stack>
);

const KnowledgeAbout = ({ sensitivity, sources, owner, editors, currentUserId, usedBy }: KnowledgeAboutProps): JSX.Element => (
  <Box sx={{ display: "grid", gap: 3, gridTemplateColumns: { xs: "1fr", md: "minmax(0, 2fr) minmax(0, 1fr)" }, alignItems: "start" }}>
    <Stack spacing={2}>
      <Paper elevation={0} sx={card}>
        <Typography variant="subtitle1" sx={{ fontWeight: 700, mb: 1.5 }}>Where documents come from</Typography>
        <Stack spacing={1.25}>
          {sources.map((s) => (
            <Stack key={s.name} direction="row" spacing={1.5} sx={{ alignItems: "center" }}>
              <Icon icon={s.icon} width={18} />
              <Typography variant="body2" sx={{ flex: 1 }}><b>{s.name}</b> - {s.path}</Typography>
              <Typography variant="caption" sx={{ color: "text.secondary" }}>{s.schedule}</Typography>
            </Stack>
          ))}
          <Typography variant="caption" sx={{ color: "var(--color-text3)" }}>
            Synced sources update on their own. To change them, ask IT.
          </Typography>
        </Stack>
      </Paper>
      <Paper elevation={0} sx={card}>
        <Typography variant="subtitle1" sx={{ fontWeight: 700, mb: 1.5 }}>People</Typography>
        <Stack spacing={1.25}>
          {owner !== undefined && <Person u={owner} role="Owner" me={owner.id === currentUserId} />}
          {editors.map((e) => <Person key={e.id} u={e} role="Editor" me={e.id === currentUserId} />)}
        </Stack>
      </Paper>
    </Stack>
    <Stack spacing={2}>
      <Paper elevation={0} sx={card}>
        <Typography variant="subtitle1" sx={{ fontWeight: 700, mb: 1 }}>Used by assistants</Typography>
        {usedBy.length === 0 ? (
          <Typography variant="body2" sx={{ color: "text.secondary" }}>None yet.</Typography>
        ) : (
          <Stack spacing={1}>
            {usedBy.map((u) => (
              <Stack key={u} direction="row" spacing={1} sx={{ alignItems: "center" }}>
                <Icon icon="material-symbols:auto-awesome-outline-rounded" width={16} />
                <Typography variant="body2">{u}</Typography>
              </Stack>
            ))}
          </Stack>
        )}
      </Paper>
      <Paper elevation={0} sx={card}>
        <Typography variant="subtitle1" sx={{ fontWeight: 700, mb: 1 }}>Sensitivity</Typography>
        <StatusChip tone={sensitivity === "restricted" ? "err" : "neutral"} label={sensitivity === "restricted" ? "Restricted" : "Internal"} />
        <Typography variant="caption" sx={{ display: "block", mt: 1, color: "text.secondary" }}>
          People only find passages they&apos;re allowed to open.
        </Typography>
      </Paper>
    </Stack>
  </Box>
);

export default KnowledgeAbout;
