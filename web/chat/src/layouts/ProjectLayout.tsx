import { NavLink, Outlet, useParams } from "react-router";
import Box from "@mui/material/Box";
import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";
import Button from "@mui/material/Button";
import { Icon } from "@iconify/react";
import { paths } from "routes/paths";
import useSWR from "swr";
import { apiEndpoints } from "routes/paths";

const tabs: ReadonlyArray<{ key: string; name: string; to: (id: string) => string }> = [
  { key: "overview", name: "Overview", to: (id) => paths.projectOverview(id) },
  { key: "knowledge", name: "Knowledge", to: (id) => paths.projectKnowledge(id) },
  { key: "instructions", name: "Instructions", to: (id) => paths.projectInstructions(id) },
  { key: "members", name: "Members", to: (id) => paths.projectMembers(id) },
  { key: "settings", name: "Settings", to: (id) => paths.projectSettings(id) },
];

interface ProjectHead {
  id: string;
  name: string;
  desc?: string;
}

const ProjectLayout = (): React.ReactElement => {
  const { id = "" } = useParams<{ id: string }>();
  const { data } = useSWR<ProjectHead>(id ? apiEndpoints.project(id) : null);

  return (
    <Box sx={{ px: { xs: 2, md: 4 }, py: 3, maxWidth: 1280, mx: "auto", width: "100%" }}>
      <Stack
        direction="row"
        alignItems="flex-end"
        justifyContent="space-between"
        gap={2}
        flexWrap="wrap"
        sx={{ mb: 2 }}
      >
        <Box>
          <Button
            component={NavLink}
            to={paths.projects}
            size="small"
            startIcon={<Icon icon="material-symbols:arrow-back-rounded" width={16} />}
            sx={{ textTransform: "none", color: "text.secondary", mb: 1 }}
          >
            Projects
          </Button>
          <Typography variant="h4" fontWeight={700}>
            {data?.name ?? "Project"}
          </Typography>
          {data?.desc != null && (
            <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5 }}>
              {data.desc}
            </Typography>
          )}
        </Box>
      </Stack>

      <Stack
        direction="row"
        spacing={3}
        sx={{ borderBottom: "1px solid", borderColor: "divider", overflowX: "auto" }}
      >
        {tabs.map((t) => (
          <Box
            key={t.key}
            component={NavLink}
            to={t.to(id)}
            sx={{
              pb: 1.5,
              fontSize: 15,
              color: "text.secondary",
              borderBottom: "2px solid transparent",
              textDecoration: "none",
              whiteSpace: "nowrap",
              "&.active": {
                color: "primary.main",
                fontWeight: 600,
                borderBottomColor: "primary.main",
              },
            }}
          >
            {t.name}
          </Box>
        ))}
      </Stack>

      <Box sx={{ pt: 3 }}>
        <Outlet />
      </Box>
    </Box>
  );
};

export default ProjectLayout;
