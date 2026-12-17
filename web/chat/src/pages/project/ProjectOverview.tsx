import { Link as RouterLink } from "react-router";
import Box from "@mui/material/Box";
import Paper from "@mui/material/Paper";
import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";
import CapacityBar from "components/common/CapacityBar";
import AvatarBubble from "components/common/AvatarBubble";
import Composer from "components/sections/chat/Composer";
import { paths } from "routes/paths";
import { relativeTime } from "lib/relativeTime";
import type { Activity, ChatSummary, ProjectFile } from "services/api/types";

export interface ProjectOverviewProps {
  projectId: string;
  projectName: string;
  instructions: string;
  capacityPct: number;
  chats: ChatSummary[];
  files: ProjectFile[];
  activity: Activity[];
  onSendChat: (text: string) => void;
  onOpenFile: (file: ProjectFile) => void;
}

const card = {
  p: 2.5,
  borderRadius: 3,
  bgcolor: "var(--color-bg2)",
} as const;

const FileTag = ({ type }: { type: string }): JSX.Element => (
  <Box
    component="span"
    sx={{
      display: "inline-block",
      px: 0.75,
      py: 0.25,
      borderRadius: 0.75,
      fontSize: 10.5,
      fontWeight: 700,
      bgcolor: type === "XLS" || type === "CSV" ? "var(--color-ok-l)" : type === "DOC" ? "var(--color-secondary-l)" : "var(--color-primary-l)",
      color: type === "XLS" || type === "CSV" ? "var(--color-ok-t)" : type === "DOC" ? "var(--color-secondary-t)" : "var(--color-primary-t)",
    }}
  >
    {type}
  </Box>
);

const ProjectOverview = ({
  projectName,
  instructions,
  capacityPct,
  chats,
  files,
  activity,
  projectId,
  onSendChat,
  onOpenFile,
}: ProjectOverviewProps): JSX.Element => (
    <Box sx={{ display: "grid", gap: 3, gridTemplateColumns: { xs: "1fr", md: "minmax(0, 2fr) minmax(0, 1fr)" }, alignItems: "start" }}>
      <Stack spacing={2.5}>
        <Box data-project-composer>
          <Composer placeholder={`Start a chat in ${projectName}...`} onSend={onSendChat} />
        </Box>
        <Stack direction="row" sx={{ alignItems: "baseline" }} spacing={1}>
          <Typography variant="h5" sx={{ fontSize: 18, fontWeight: 700 }}>Chats</Typography>
          <Typography sx={{ color: "var(--color-text3)", fontWeight: 500 }}>{chats.length}</Typography>
        </Stack>
        {chats.length === 0 ? (
          <Paper elevation={0} sx={{ ...card, textAlign: "center", color: "text.secondary" }}>
            No chats yet - start one above.
          </Paper>
        ) : (
          <Paper elevation={0} sx={{ border: "1px solid var(--color-line)", borderRadius: 3, bgcolor: "var(--color-surface)", overflow: "hidden" }}>
            {chats.map((c, i) => (
              <Stack
                key={c.id}
                component={RouterLink}
                to={paths.chat(c.id)}
                direction="row"
                spacing={2}
                sx={{
                  alignItems: "center",
                  px: 2.25,
                  py: 1.75,
                  textDecoration: "none",
                  color: "inherit",
                  borderTop: i === 0 ? 0 : "1px solid var(--color-line)",
                  "&:hover": { bgcolor: "var(--color-bg2)" },
                }}
              >
                <Box sx={{ flex: 1, minWidth: 0 }}>
                  <Typography sx={{ fontWeight: 600 }} noWrap>{c.title}</Typography>
                  <Typography variant="body2" sx={{ color: "text.secondary" }} noWrap>{c.previewText}</Typography>
                </Box>
                <Typography variant="caption" sx={{ color: "var(--color-text3)" }}>{relativeTime(c.updatedAt)}</Typography>
              </Stack>
            ))}
          </Paper>
        )}
      </Stack>

      <Stack spacing={2}>
        <Paper elevation={0} sx={card}>
          <Stack direction="row" sx={{ alignItems: "center", mb: 1 }}>
            <Typography variant="subtitle1" sx={{ fontWeight: 700, flex: 1 }}>Instructions</Typography>
            <Typography component={RouterLink} to={paths.projectInstructions(projectId)} variant="body2" sx={{ color: "primary.main", textDecoration: "none" }}>
              Edit
            </Typography>
          </Stack>
          <Typography variant="body2" sx={{ color: "text.secondary" }}>
            {instructions === "" ? "No instructions yet." : instructions}
          </Typography>
        </Paper>

        <Paper elevation={0} sx={card}>
          <Stack direction="row" sx={{ alignItems: "center", mb: 1.5 }}>
            <Typography variant="subtitle1" sx={{ fontWeight: 700, flex: 1 }}>Knowledge</Typography>
            <Typography component={RouterLink} to={paths.projectKnowledge(projectId)} variant="body2" sx={{ color: "primary.main", textDecoration: "none" }}>
              Manage
            </Typography>
          </Stack>
          <CapacityBar usedPct={capacityPct} detailText={`${String(capacityPct)}% of project capacity used`} />
          <Box sx={{ display: "grid", gap: 1, gridTemplateColumns: "1fr 1fr", mt: 2 }}>
            {files.slice(0, 4).map((f) => (
              <Box
                key={f.id}
                component="button"
                type="button"
                onClick={() => { onOpenFile(f); }}
                sx={{
                  p: 1.25,
                  textAlign: "left",
                  font: "inherit",
                  cursor: "pointer",
                  borderRadius: 2,
                  border: "1px solid var(--color-line)",
                  bgcolor: "var(--color-surface)",
                  minWidth: 0,
                  "&:hover": { borderColor: "var(--color-line2)" },
                }}
              >
                <FileTag type={f.type} />
                <Typography variant="body2" noWrap sx={{ fontWeight: 600, mt: 1 }}>{f.name}</Typography>
                <Typography variant="caption" sx={{ color: "text.secondary" }}>{f.size}</Typography>
              </Box>
            ))}
          </Box>
        </Paper>

        <Paper elevation={0} sx={card}>
          <Typography variant="subtitle1" sx={{ fontWeight: 700, mb: 1.5 }}>Activity</Typography>
          <Stack spacing={1.5}>
            {activity.map((a, i) => (
              <Stack key={i} direction="row" spacing={1.25} sx={{ alignItems: "center" }}>
                <AvatarBubble name={a.actor.name} size={26} bg={a.actor.colorBg ?? "var(--color-primary-l)"} fg={a.actor.colorFg ?? "var(--color-primary-t)"} />
                <Typography variant="body2" sx={{ flex: 1 }}>
                  <b>{a.actor.name.split(" ")[0]}</b> {a.text}
                </Typography>
                <Typography variant="caption" sx={{ color: "var(--color-text3)" }}>{relativeTime(a.at)}</Typography>
              </Stack>
            ))}
            {activity.length === 0 && (
              <Typography variant="body2" sx={{ color: "text.secondary" }}>No activity yet.</Typography>
            )}
          </Stack>
        </Paper>
      </Stack>
    </Box>
);

export default ProjectOverview;
