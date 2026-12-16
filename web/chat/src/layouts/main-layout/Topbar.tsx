import { useEffect, useState } from "react";
import Avatar from "@mui/material/Avatar";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import IconButton from "@mui/material/IconButton";
import Stack from "@mui/material/Stack";
import Tooltip from "@mui/material/Tooltip";
import Typography from "@mui/material/Typography";
import { Icon } from "@iconify/react";
import { useSettings } from "providers/SettingsProvider";
import WorkspaceSwitcher from "./WorkspaceSwitcher";
import NotificationsMenu from "./NotificationsMenu";
import UserMenu from "./UserMenu";
import CommandPalette from "./CommandPalette";

const Topbar = (): JSX.Element => {
  const { settings, update } = useSettings();
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [userAnchor, setUserAnchor] = useState<HTMLElement | null>(null);

  useEffect(() => {
    const onKey = (e: KeyboardEvent): void => {
      const mod = e.ctrlKey || e.metaKey;
      if (mod && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setPaletteOpen(true);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const toggleTheme = (): void => {
    const next = settings.themePreset === "dark" ? "light" : "dark";
    update({ themePreset: next });
  };

  return (
    <Box
      component="header"
      sx={{
        height: 72,
        display: "flex",
        alignItems: "center",
        px: 2.5,
        borderBottom: "1px solid var(--color-line)",
        bgcolor: "var(--color-surface)",
        position: "sticky",
        top: 0,
        zIndex: 10,
      }}
    >
      <WorkspaceSwitcher />
      <Button
        startIcon={<Icon icon="material-symbols:search-rounded" width={18} />}
        onClick={() => setPaletteOpen(true)}
        sx={{
          ml: 2,
          px: 1.5,
          color: "text.secondary",
          bgcolor: "var(--color-bg2)",
          "&:hover": { bgcolor: "var(--color-bg3)" },
          borderRadius: 2,
          minWidth: 260,
          justifyContent: "flex-start",
        }}
      >
        <Typography variant="body2" sx={{ flex: 1, textAlign: "left", fontWeight: 400 }}>
          Search or run a command…
        </Typography>
        <Box
          component="kbd"
          sx={{
            fontFamily: "ui-monospace, monospace",
            fontSize: 11,
            px: 0.75,
            py: 0.25,
            borderRadius: 1,
            border: "1px solid var(--color-line2)",
            bgcolor: "var(--color-bg)",
          }}
        >
          Ctrl K
        </Box>
      </Button>
      <Box sx={{ flex: 1 }} />
      <Stack direction="row" alignItems="center" spacing={0.5}>
        <IconButton aria-label="Toggle theme" onClick={toggleTheme}>
          <Icon
            icon={
              settings.themePreset === "dark"
                ? "material-symbols:light-mode-outline-rounded"
                : "material-symbols:dark-mode-outline-rounded"
            }
            width={20}
          />
        </IconButton>
        <NotificationsMenu />
        <Tooltip title="Account" arrow>
          <IconButton aria-label="Open account menu" onClick={(e) => setUserAnchor(e.currentTarget)}>
            <Avatar sx={{ width: 28, height: 28, fontSize: 13 }}>U</Avatar>
          </IconButton>
        </Tooltip>
        <UserMenu anchorEl={userAnchor} onClose={() => setUserAnchor(null)} />
      </Stack>
      <CommandPalette open={paletteOpen} onClose={() => setPaletteOpen(false)} />
    </Box>
  );
};

export default Topbar;
