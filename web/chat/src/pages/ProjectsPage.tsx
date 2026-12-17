import { useState } from "react";
import { useNavigate } from "react-router";
import useSWR, { useSWRConfig } from "swr";
import { useSnackbar } from "notistack";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import InputAdornment from "@mui/material/InputAdornment";
import Skeleton from "@mui/material/Skeleton";
import Stack from "@mui/material/Stack";
import TextField from "@mui/material/TextField";
import { Icon } from "@iconify/react";
import PageHeader from "components/common/PageHeader";
import Tabs from "components/common/Tabs";
import EmptyState from "components/common/EmptyState";
import ProjectCard from "components/sections/projects/ProjectCard";
import NewProjectDialog, {
  type NewProjectFormValues,
} from "components/sections/projects/NewProjectDialog";
import { useDebouncedValue } from "hooks/useDebouncedValue";
import { createProject } from "services/api/projects";
import { paths } from "routes/paths";
import type { ProjectPage } from "services/api/types";

type TabValue = "mine" | "shared" | "archived";

const emptyCopy: Record<TabValue, { title: string; subtitle: string; icon: string }> = {
  mine: { title: "No projects yet", subtitle: "Create a project to group chats, files and instructions.", icon: "material-symbols:folder-open-outline-rounded" },
  shared: { title: "Nothing shared with you", subtitle: "Projects other people invite you to appear here.", icon: "material-symbols:group-outline-rounded" },
  archived: { title: "No archived projects.", subtitle: "Archived projects keep their chats and can be restored.", icon: "material-symbols:archive-outline-rounded" },
};

const ProjectsPage = (): JSX.Element => {
  const [tab, setTab] = useState<TabValue>("mine");
  const [q, setQ] = useState("");
  const [dialogOpen, setDialogOpen] = useState(false);
  const debouncedQ = useDebouncedValue(q, 200);
  const navigate = useNavigate();
  const { mutate } = useSWRConfig();
  const { enqueueSnackbar } = useSnackbar();

  const key = `/projects?tab=${tab}${debouncedQ.trim() === "" ? "" : `&q=${encodeURIComponent(debouncedQ.trim())}`}`;
  const { data, isLoading } = useSWR<ProjectPage>(key);
  const items = data?.items ?? [];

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

      <Stack
        direction={{ xs: "column", sm: "row" }}
        spacing={2}
        sx={{ justifyContent: "space-between", alignItems: { xs: "stretch", sm: "flex-end" }, borderBottom: "1px solid var(--color-line)" }}
      >
        <Box sx={{ "& .MuiTabs-root": { borderBottom: 0 } }}>
          <Tabs
            value={tab}
            onChange={(v) => { setTab(v as TabValue); }}
            items={[
              { value: "mine", label: "My projects" },
              { value: "shared", label: "Shared with me" },
              { value: "archived", label: "Archived" },
            ]}
          />
        </Box>
        <TextField
          size="small"
          placeholder="Search projects"
          value={q}
          onChange={(e) => { setQ(e.target.value); }}
          sx={{ mb: 1, width: { xs: "100%", sm: 280 } }}
          slotProps={{
            htmlInput: { "aria-label": "Search projects" },
            input: {
              startAdornment: (
                <InputAdornment position="start">
                  <Icon icon="material-symbols:search-rounded" width={18} />
                </InputAdornment>
              ),
            },
          }}
        />
      </Stack>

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
        {!isLoading && tab === "mine" && q.trim() === "" && (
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
        <EmptyState
          {...(q.trim() === "" ? emptyCopy[tab] : { title: "No matches", subtitle: `No projects match "${q.trim()}".`, icon: "material-symbols:search-off-rounded" })}
        />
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
