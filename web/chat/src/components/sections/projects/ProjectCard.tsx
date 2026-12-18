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
        gap: 1,
        p: 2.25,
        borderRadius: "14px",
        bgcolor: "var(--color-bg2)",
        textDecoration: "none",
        color: "var(--color-text)",
        "&:hover": { bgcolor: "var(--color-bg3)" },
      }}
    >
      <Stack direction="row" sx={{ alignItems: "center", justifyContent: "space-between" }}>
        <Box
          sx={{
            width: 36,
            height: 36,
            borderRadius: "50%",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            bgcolor: colorToTone[project.color],
            color: colorToFg[project.color],
          }}
        >
          <Icon icon="material-symbols:folder-outline-rounded" width={18} />
        </Box>
        {project.starred === true && (
          <Box sx={{ color: "var(--color-secondary)", display: "flex" }} role="img" aria-label="Starred">
            <Icon icon="material-symbols:star-outline-rounded" width={18} />
          </Box>
        )}
      </Stack>
      <Typography sx={{ fontSize: 15, fontWeight: 700, mt: 0.5, lineHeight: 1.5 }}>{project.name}</Typography>
      <Typography
        sx={{
          fontSize: 13,
          lineHeight: 1.5,
          color: "var(--color-text2)",
          display: "-webkit-box",
          WebkitLineClamp: 2,
          // eslint-disable-next-line @typescript-eslint/no-deprecated -- required with WebkitLineClamp for multi-line clamp
          WebkitBoxOrient: "vertical",
          overflow: "hidden",
        }}
      >
        {project.desc}
      </Typography>
      <Stack direction="row" sx={{ alignItems: "center", mt: 0.5, gap: 1.25 }}>
        <Typography sx={{ flex: 1, fontSize: 12, lineHeight: 1.5, color: "var(--color-text2)" }}>
          {plural(project.chats ?? 0, "chat")} {"·"} {plural(project.filesCount ?? 0, "file")} {"·"} {relativeTime(project.updatedAt)}
        </Typography>
        <Stack direction="row" sx={{ alignItems: "center" }}>
          {members.slice(0, 3).map((m, i) => (
            <Box key={m.id} sx={{ ml: i === 0 ? 0 : "-8px", border: "2px solid var(--color-bg2)", borderRadius: "50%", display: "inline-flex" }}>
              <AvatarBubble name={m.name} size={24} bg={m.colorBg ?? "var(--color-primary-l)"} fg={m.colorFg ?? "var(--color-primary-t)"} />
            </Box>
          ))}
        </Stack>
      </Stack>
    </Paper>
  );
};

export default ProjectCard;
