import { NavLink } from "react-router";
import Box from "@mui/material/Box";
import Tooltip from "@mui/material/Tooltip";
import Stack from "@mui/material/Stack";
import { Icon } from "@iconify/react";
import { sitemap } from "routes/sitemap";
import { brand } from "config";

const Rail = (): JSX.Element => (
  <Box
    component="nav"
    aria-label="Primary"
    sx={{
      width: 72,
      flexShrink: 0,
      display: "flex",
      flexDirection: "column",
      alignItems: "center",
      bgcolor: "var(--color-surface)",
      borderRight: "1px solid var(--color-line)",
      pt: 1.5,
      gap: 0.5,
      position: "sticky",
      top: 0,
      height: "100vh",
    }}
  >
    <Box
      sx={{
        width: 40,
        height: 40,
        borderRadius: 2,
        bgcolor: "var(--color-primary)",
        color: "var(--color-on-primary)",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        mb: 1,
      }}
    >
      <Icon icon="material-symbols:bolt-rounded" width={22} />
    </Box>
    <Stack spacing={0.25} alignItems="center" sx={{ flex: 1, overflow: "auto", py: 0.5 }}>
      {sitemap.flatMap((group) =>
        group.items.map((item) => (
          <Tooltip key={item.key} title={item.label} placement="right">
            <NavLink
              to={item.path}
              end={item.path === "/"}
              aria-label={item.label}
              style={({ isActive }) => ({
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                width: 44,
                height: 44,
                borderRadius: 10,
                color: isActive ? "var(--color-primary-t)" : "var(--color-muted)",
                backgroundColor: isActive ? "var(--color-primary-l)" : "transparent",
                textDecoration: "none",
              })}
            >
              <Icon icon={item.icon} width={22} />
            </NavLink>
          </Tooltip>
        )),
      )}
    </Stack>
    <Tooltip title="Settings" placement="right">
      <NavLink
        to="/settings/profile"
        aria-label="Settings"
        style={({ isActive }) => ({
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          width: 44,
          height: 44,
          marginBottom: 12,
          borderRadius: 10,
          color: isActive ? "var(--color-primary-t)" : "var(--color-muted)",
          backgroundColor: isActive ? "var(--color-primary-l)" : "transparent",
          textDecoration: "none",
        })}
      >
        <Icon icon="material-symbols:settings-outline-rounded" width={22} />
      </NavLink>
    </Tooltip>
  </Box>
);

export default Rail;
