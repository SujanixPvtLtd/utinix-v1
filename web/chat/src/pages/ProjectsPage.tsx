import { useMemo, useState } from "react";
import useSWR from "swr";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Skeleton from "@mui/material/Skeleton";
import Stack from "@mui/material/Stack";
import { Icon } from "@iconify/react";
import PageHeader from "components/common/PageHeader";
import Tabs from "components/common/Tabs";
import ProjectCard, {
  type ProjectCardData,
} from "components/sections/projects/ProjectCard";
import NewProjectDialog, {
  type NewProjectFormValues,
} from "components/sections/projects/NewProjectDialog";

type TabValue = "mine" | "shared" | "archived";

interface ProjectPage {
  items: ProjectCardData[];
}

const ProjectsPage = (): JSX.Element => {
  const [tab, setTab] = useState<TabValue>("mine");
  const [dialogOpen, setDialogOpen] = useState(false);
  const { data, isLoading, mutate } = useSWR<ProjectPage>(`/projects?tab=${tab}`);

  const items = useMemo(() => data?.items ?? [], [data]);

  const handleCreate = async (values: NewProjectFormValues): Promise<void> => {
    await fetch("/api/v1/projects", {
      method: "POST",
      credentials: "include",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(values),
    });
    await mutate();
  };

  return (
    <Box sx={{ px: { xs: 2.5, md: 5 }, py: { xs: 3, md: 4 }, maxWidth: 1280, mx: "auto" }}>
      <PageHeader
        title="Projects"
        description="Group chats, instructions and knowledge by workstream."
        actions={
          <Button
            variant="contained"
            startIcon={<Icon icon="material-symbols:add-rounded" width={18} />}
            onClick={() => setDialogOpen(true)}
          >
            New project
          </Button>
        }
      />

      <Tabs
        value={tab}
        onChange={(v) => setTab(v as TabValue)}
        items={[
          { value: "mine", label: "Mine" },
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
          <Skeleton key={i} variant="rounded" height={140} />
        ))}
        {!isLoading && items.map((p) => <ProjectCard key={p.id} project={p} />)}
      </Box>

      {!isLoading && items.length === 0 && (
        <Stack alignItems="center" sx={{ py: 8, color: "text.secondary" }}>
          <Icon icon="material-symbols:folder-off-outline-rounded" width={48} />
          <Box sx={{ mt: 1 }}>No projects in this view.</Box>
        </Stack>
      )}

      <NewProjectDialog
        open={dialogOpen}
        onClose={() => setDialogOpen(false)}
        onCreate={handleCreate}
      />
    </Box>
  );
};

export default ProjectsPage;
