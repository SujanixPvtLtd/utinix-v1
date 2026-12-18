import { useState } from "react";
import { Navigate, useNavigate, useParams } from "react-router";
import useSWR, { useSWRConfig } from "swr";
import { useSnackbar } from "notistack";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Skeleton from "@mui/material/Skeleton";
import Stack from "@mui/material/Stack";
import { Icon } from "@iconify/react";
import PageHeader from "components/common/PageHeader";
import Tabs from "components/common/Tabs";
import ProjectCard from "components/sections/projects/ProjectCard";
import NewProjectDialog, {
  type NewProjectFormValues,
} from "components/sections/projects/NewProjectDialog";
import { createProject } from "services/api/projects";
import { paths } from "routes/paths";
import type { ProjectPage } from "services/api/types";

type TabValue = "mine" | "shared" | "archived";

const tabPath: Record<TabValue, string> = { mine: "/projects", shared: "/projects/shared", archived: "/projects/archived" };

const emptyCopy: Record<TabValue, { text: string; icon: string }> = {
  mine: { text: "No projects yet.", icon: "material-symbols:folder-open-outline-rounded" },
  shared: { text: "Nothing shared with you.", icon: "material-symbols:group-outline-rounded" },
  archived: { text: "No archived projects.", icon: "material-symbols:archive-outline-rounded" },
};

const ProjectsPage = (): JSX.Element => {
  const { tab: tabParam } = useParams<{ tab?: string }>();
  const tab: TabValue = tabParam === "shared" || tabParam === "archived" ? tabParam : "mine";
  const [dialogOpen, setDialogOpen] = useState(false);
  const navigate = useNavigate();
  const { mutate } = useSWRConfig();
  const { enqueueSnackbar } = useSnackbar();

  const key = `/projects?tab=${tab}`;
  const { data, isLoading } = useSWR<ProjectPage>(key);
  const items = data?.items ?? [];

  if (tabParam !== undefined && tabParam !== "shared" && tabParam !== "archived") return <Navigate to="/projects" replace />;

  const handleCreate = async (values: NewProjectFormValues): Promise<void> => {
    const p = await createProject(values);
    await mutate((k) => typeof k === "string" && k.startsWith("/projects"));
    enqueueSnackbar("Project created", { variant: "success" });
    void navigate(paths.project(p.id));
  };

  return (
    <Box sx={{ px: { xs: 2.5, md: 5 }, py: { xs: 3, md: 4 }, maxWidth: 1280, mx: "auto" }}>
      <PageHeader
        title="Projects"
        description="Group chats with shared files and instructions so everyone starts with the same context."
        actions={
          <Button
            variant="contained"
            startIcon={<Icon icon="material-symbols:add-rounded" width={18} />}
            onClick={() => { setDialogOpen(true); }}
          >
            New project
          </Button>
        }
      />

      <Tabs
        value={tab}
        onChange={(v) => { void navigate(tabPath[v as TabValue]); }}
        items={[
          { value: "mine", label: "My projects" },
          { value: "shared", label: "Shared with me" },
          { value: "archived", label: "Archived" },
        ]}
      />

      <Box
        sx={{
          mt: 3,
          display: "grid",
          gap: 2,
          gridTemplateColumns: { xs: "1fr", sm: "repeat(2, 1fr)", md: "repeat(3, 1fr)" },
        }}
      >
        {isLoading && Array.from({ length: 6 }).map((_, i) => (
          <Skeleton key={i} variant="rounded" height={170} />
        ))}
        {!isLoading && items.map((p) => <ProjectCard key={p.id} project={p} />)}
        {!isLoading && tab === "mine" && (
          <Box
            component="button"
            type="button"
            onClick={() => { setDialogOpen(true); }}
            sx={{
              minHeight: 170,
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              justifyContent: "center",
              gap: 1,
              borderRadius: 3,
              border: "1.5px dashed var(--color-line2)",
              bgcolor: "transparent",
              color: "var(--color-text2)",
              font: "inherit",
              cursor: "pointer",
              "&:hover": { borderColor: "var(--color-primary)", color: "var(--color-primary)" },
            }}
          >
            <Icon icon="material-symbols:add-rounded" width={28} />
            <b>New project</b>
          </Box>
        )}
      </Box>

      {!isLoading && items.length === 0 && (
        <Stack sx={{ py: 6, px: 2.5, alignItems: "center", gap: 1.5, color: "var(--color-text2)", textAlign: "center" }}>
          <Icon icon={emptyCopy[tab].icon} width={28} />
          <p style={{ margin: 0 }}>{emptyCopy[tab].text}</p>
        </Stack>
      )}

      <NewProjectDialog
        open={dialogOpen}
        onClose={() => { setDialogOpen(false); }}
        onCreate={handleCreate}
      />
    </Box>
  );
};

export default ProjectsPage;
