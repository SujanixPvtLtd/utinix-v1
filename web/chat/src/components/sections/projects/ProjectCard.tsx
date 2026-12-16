import { Link as RouterLink } from "react-router";
import { Icon } from "@iconify/react";
import Box from "@mui/material/Box";
import Paper from "@mui/material/Paper";
import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";
import AvatarBubble from "components/common/AvatarBubble";
import { paths } from "routes/paths";
import { relativeTime } from "lib/relativeTime";
import type { ProjectColor, ProjectSummary } from "services/api/types";

export const colorToTone: Record<ProjectColor, string> = {
  pri: "var(--color-primary-l)",
  sec: "var(--color-secondary-l)",
  ok: "var(--color-ok-l)",
  warn: "var(--color-warn-l)",
  err: "var(--color-err-l)",
};

export const colorToFg: Record<ProjectColor, string> = {
  pri: "var(--color-primary-t)",
  sec: "var(--color-secondary-t)",
  ok: "var(--color-ok-t)",
  warn: "var(--color-warn-t)",
  err: "var(--color-err-t)",
};

const plural = (n: number, word: string): string => `${String(n)} ${word}${n === 1 ? "" : "s"}`;

export interface ProjectCardProps {
  project: ProjectSummary;
}

const ProjectCard = ({ project }: ProjectCardProps): JSX.Element => {
  const members = project.members ?? [];
  return (
    <Paper
      component={RouterLink}
      to={paths.project(project.id)}
      elevation={0}
      sx={{
        display: "flex",
        flexDirection: "column",
        gap: 1.25,
        p: 2.25,
        minHeight: 170,
        borderRadius: 3,
        bgcolor: "var(--color-bg2)",
        textDecoration: "none",
        color: "var(--color-text)",
        "&:hover": { bgcolor: "var(--color-bg3)" },
      }}
    >
      <Stack direction="row" spacing={1.5} sx={{ alignItems: "center" }}>
        <Box
          sx={{
            width: 40,
            height: 40,
            borderRadius: 1.5,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            bgcolor: colorToTone[project.color],
            color: colorToFg[project.color],
          }}
        >
          <Icon icon="material-symbols:folder-outline-rounded" width={22} />
        </Box>
        <Typography variant="subtitle1" sx={{ fontWeight: 600, flex: 1, minWidth: 0 }} noWrap>
          {project.name}
        </Typography>
        {project.starred === true && (
          <Box sx={{ color: "var(--color-warn-t)", display: "flex" }} aria-label="Starred">
            <Icon icon="material-symbols:star-rounded" width={18} />
          </Box>
        )}
      </Stack>
      <Typography
        variant="body2"
        sx={{
          color: "text.secondary",
          display: "-webkit-box",
          WebkitLineClamp: 2,
          // eslint-disable-next-line @typescript-eslint/no-deprecated -- required with WebkitLineClamp for multi-line clamp
          WebkitBoxOrient: "vertical",
          overflow: "hidden",
          flex: 1,
        }}
      >
        {project.desc}
      </Typography>
      <Stack direction="row" sx={{ alignItems: "center", justifyContent: "space-between" }}>
        <Typography variant="caption" sx={{ color: "text.secondary" }}>
          {plural(project.chats ?? 0, "chat")} - {plural(project.filesCount ?? 0, "file")} - {relativeTime(project.updatedAt)}
        </Typography>
        <Stack direction="row" sx={{ alignItems: "center" }}>
          {members.slice(0, 4).map((m, i) => (
            <Box key={m.id} sx={{ ml: i === 0 ? 0 : -0.75, border: "2px solid var(--color-bg2)", borderRadius: "50%", display: "inline-flex" }}>
              <AvatarBubble name={m.name} size={24} bg={m.colorBg ?? "var(--color-primary-l)"} fg={m.colorFg ?? "var(--color-primary-t)"} />
            </Box>
          ))}
          {members.length > 4 && (
            <Typography variant="caption" sx={{ ml: 0.5, color: "text.secondary" }}>+{members.length - 4}</Typography>
          )}
        </Stack>
      </Stack>
    </Paper>
  );
};

export default ProjectCard;
