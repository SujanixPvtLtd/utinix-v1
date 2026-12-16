import Avatar from "@mui/material/Avatar";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Paper from "@mui/material/Paper";
import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";
import { Icon } from "@iconify/react";
import CapacityBar from "components/common/CapacityBar";

interface Chat {
  id: string;
  title: string;
  when: string;
}
interface Activity {
  id: string;
  actor: string;
  text: string;
  at: string;
}
interface FileThumb {
  id: string;
  name: string;
  type: string;
}

export interface ProjectOverviewProps {
  projectId: string;
  instructions: string;
  capacityPct: number;
  chats: Chat[];
  files: FileThumb[];
  activity: Activity[];
}

const ProjectOverview = ({
  projectId,
  instructions,
  capacityPct,
  chats,
  files,
  activity,
}: ProjectOverviewProps): JSX.Element => (
  <Stack spacing={3}>
    <Paper elevation={0} sx={{ p: 2.5, borderRadius: 3, bgcolor: "var(--color-surface)", border: "1px solid var(--color-line)" }}>
      <Typography variant="subtitle2" sx={{ color: "text.secondary", mb: 1 }}>
        Start a new chat in this project
      </Typography>
      <Stack direction="row" spacing={1}>
        <Box
          component="input"
          placeholder={`Ask the ${projectId} project…`}
          sx={{
            flex: 1,
            height: 44,
            px: 2,
            borderRadius: 2,
            border: "1px solid var(--color-line2)",
            fontSize: 15,
            "&:focus": { outline: "none", borderColor: "var(--color-primary)" },
          }}
        />
        <Button variant="contained" startIcon={<Icon icon="material-symbols:send-outline-rounded" width={18} />}>
          Send
        </Button>
      </Stack>
    </Paper>

    <Box sx={{ display: "grid", gap: 3, gridTemplateColumns: { xs: "1fr", md: "2fr 1fr" } }}>
      <Paper elevation={0} sx={{ p: 2.5, borderRadius: 3, bgcolor: "var(--color-bg2)" }}>
        <Typography variant="h6" sx={{ fontWeight: 700 }}>Recent chats</Typography>
        <Stack sx={{ mt: 2 }} divider={<Box sx={{ height: 1, bgcolor: "var(--color-line)" }} />}>
          {chats.map((c) => (
            <Stack key={c.id} direction="row" alignItems="center" sx={{ py: 1.25 }} spacing={2}>
              <Icon icon="material-symbols:chat-bubble-outline-rounded" width={18} />
              <Typography sx={{ flex: 1, fontWeight: 500 }} noWrap>{c.title}</Typography>
              <Typography variant="caption" sx={{ color: "text.secondary" }}>{c.when}</Typography>
            </Stack>
          ))}
          {chats.length === 0 && (
            <Typography variant="body2" sx={{ color: "text.secondary", py: 1 }}>No chats yet.</Typography>
          )}
        </Stack>
      </Paper>

      <Stack spacing={2}>
        <Paper elevation={0} sx={{ p: 2.5, borderRadius: 3, bgcolor: "var(--color-bg2)" }}>
          <Typography variant="subtitle2" sx={{ fontWeight: 700, mb: 1 }}>Instructions</Typography>
          <Typography variant="body2" sx={{ color: "text.secondary", display: "-webkit-box", WebkitLineClamp: 4, WebkitBoxOrient: "vertical", overflow: "hidden" }}>
            {instructions === "" ? "No instructions yet." : instructions}
          </Typography>
        </Paper>
        <Paper elevation={0} sx={{ p: 2.5, borderRadius: 3, bgcolor: "var(--color-bg2)" }}>
          <Typography variant="subtitle2" sx={{ fontWeight: 700, mb: 1 }}>Knowledge</Typography>
          <CapacityBar label="Storage used" usedPct={capacityPct} />
          <Stack direction="row" spacing={1.5} sx={{ mt: 2, flexWrap: "wrap" }}>
            {files.slice(0, 4).map((f) => (
              <Stack key={f.id} direction="row" spacing={1} alignItems="center" sx={{ fontSize: 13 }}>
                <Icon icon="material-symbols:description-outline-rounded" width={16} />
                <span>{f.name}</span>
              </Stack>
            ))}
          </Stack>
        </Paper>
      </Stack>
    </Box>

    <Paper elevation={0} sx={{ p: 2.5, borderRadius: 3, bgcolor: "var(--color-bg2)" }}>
      <Typography variant="h6" sx={{ fontWeight: 700, mb: 1 }}>Activity</Typography>
      <Stack spacing={1.5}>
        {activity.map((a) => (
          <Stack key={a.id} direction="row" spacing={1.5} alignItems="flex-start">
            <Avatar sx={{ width: 28, height: 28, fontSize: 12 }}>{a.actor.slice(0, 2)}</Avatar>
            <Box sx={{ flex: 1 }}>
              <Typography variant="body2"><b>{a.actor}</b> {a.text}</Typography>
              <Typography variant="caption" sx={{ color: "text.secondary" }}>{a.at}</Typography>
            </Box>
          </Stack>
        ))}
      </Stack>
    </Paper>
  </Stack>
);

export default ProjectOverview;
