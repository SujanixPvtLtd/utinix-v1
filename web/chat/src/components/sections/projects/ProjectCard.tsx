import { Link as RouterLink } from "react-router";
import { Icon } from "@iconify/react";
import Avatar from "@mui/material/Avatar";
import AvatarGroup from "@mui/material/AvatarGroup";
import Box from "@mui/material/Box";
import Paper from "@mui/material/Paper";
import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";

export interface ProjectCardMember {
  id: string;
  name: string;
  short?: string;
}

export interface ProjectCardData {
  id: string;
  name: string;
  color: "pri" | "sec" | "ok" | "warn" | "err";
  desc: string;
  updatedAt: string;
  chatCount: number;
  fileCount: number;
  members: ProjectCardMember[];
}

export interface ProjectCardProps {
  project: ProjectCardData;
}

const colorToToken: Record<ProjectCardData["color"], string> = {
  pri: "var(--color-primary-l)",
  sec: "var(--color-secondary-l)",
  ok: "var(--color-ok-l)",
  warn: "var(--color-warn-l)",
  err: "var(--color-err-l)",
};

const colorToFg: Record<ProjectCardData["color"], string> = {
  pri: "var(--color-primary-t)",
  sec: "var(--color-secondary-t)",
  ok: "var(--color-ok-t)",
  warn: "var(--color-warn-t)",
  err: "var(--color-err-t)",
};

const ProjectCard = ({ project }: ProjectCardProps): JSX.Element => (
  <Paper
    component={RouterLink}
    to={`/project/${project.id}`}
    elevation={0}
    sx={{
      display: "flex",
      flexDirection: "column",
      gap: 1,
      p: 2.25,
      borderRadius: 2.5,
      bgcolor: "var(--color-bg2)",
      textDecoration: "none",
      color: "var(--color-text)",
      "&:hover": { bgcolor: "var(--color-bg3)" },
    }}
  >
    <Stack direction="row" alignItems="center" spacing={1.5}>
      <Box
        sx={{
          width: 40,
          height: 40,
          borderRadius: 1.25,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          bgcolor: colorToToken[project.color],
          color: colorToFg[project.color],
        }}
      >
        <Icon icon="material-symbols:folder-rounded" width={22} />
      </Box>
      <Typography variant="subtitle1" sx={{ fontWeight: 600, flex: 1, minWidth: 0 }} noWrap>
        {project.name}
      </Typography>
    </Stack>
    <Typography
      variant="body2"
      sx={{
        color: "text.secondary",
        display: "-webkit-box",
        WebkitLineClamp: 2,
        WebkitBoxOrient: "vertical",
        overflow: "hidden",
        minHeight: 40,
      }}
    >
      {project.desc}
    </Typography>
    <Stack direction="row" alignItems="center" justifyContent="space-between" sx={{ mt: 1 }}>
      <Typography variant="caption" sx={{ color: "text.secondary" }}>
        {project.chatCount} chats · {project.fileCount} files · {project.updatedAt}
      </Typography>
      <AvatarGroup
        max={4}
        sx={{ "& .MuiAvatar-root": { width: 24, height: 24, fontSize: 11 } }}
      >
        {project.members.map((m) => (
          <Avatar key={m.id} alt={m.name}>
            {m.short ?? m.name.slice(0, 2)}
          </Avatar>
        ))}
      </AvatarGroup>
    </Stack>
  </Paper>
);

export default ProjectCard;
