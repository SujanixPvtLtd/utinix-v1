import type { ElementType } from "react";
import { NavLink, Outlet, useParams } from "react-router";
import Box from "@mui/material/Box";
import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";
import Button from "@mui/material/Button";
import Chip from "@mui/material/Chip";
import { Icon } from "@iconify/react";
import useSWR from "swr";
import { paths, apiEndpoints } from "routes/paths";

const NavLinkEl = NavLink as unknown as ElementType;

const tabs = [
  { key: "overview", name: "Overview", to: paths.agentOverview },
  { key: "runs", name: "Runs", to: paths.agentRuns },
  { key: "settings", name: "Settings", to: paths.agentSettings },
] as const;

interface AgentHead {
  id: string;
  name: string;
  level?: 1 | 2 | 3 | 4;
  status?: string;
}

const AgentLayout = (): React.ReactElement => {
  const { id = "" } = useParams<{ id: string }>();
  const { data } = useSWR<AgentHead>(id ? apiEndpoints.agent(id) : null);

  return (
    <Box sx={{ px: { xs: 2, md: 4 }, py: 3, maxWidth: 1280, mx: "auto", width: "100%" }}>
      <Button
        component={NavLinkEl}
        to={paths.agents}
        size="small"
        startIcon={<Icon icon="material-symbols:arrow-back-rounded" width={16} />}
        sx={{ textTransform: "none", color: "text.secondary", mb: 1 }}
      >
        Agents
      </Button>
      <Stack direction="row" alignItems="center" gap={1.5} sx={{ mb: 2 }}>
        <Typography variant="h4" fontWeight={700}>
          {data?.name ?? "Agent"}
        </Typography>
        {data?.level != null && <Chip label={`Level ${String(data.level)}`} size="small" />}
        {data?.status != null && (
          <Chip label={data.status} size="small" variant="outlined" />
        )}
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

export default AgentLayout;
