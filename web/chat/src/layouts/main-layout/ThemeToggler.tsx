import IconButton from "@mui/material/IconButton";
import Tooltip from "@mui/material/Tooltip";
import { Icon } from "@iconify/react";
import { useSettings } from "providers/SettingsProvider";

const ThemeToggler = (): React.ReactElement => {
  const { config, setConfig } = useSettings();
  const isDark = config.themePreset === "dark";

  const toggle = (): void => {
    setConfig({ themePreset: isDark ? "light" : "dark" });
  };

  return (
    <Tooltip title={isDark ? "Light mode" : "Dark mode"} arrow>
      <IconButton
        onClick={toggle}
        aria-label={isDark ? "Switch to light mode" : "Switch to dark mode"}
        sx={{ bgcolor: "action.hover" }}
      >
        <Icon
          icon={
            isDark
              ? "material-symbols:light-mode-outline-rounded"
              : "material-symbols:dark-mode-outline-rounded"
          }
          width={20}
        />
      </IconButton>
    </Tooltip>
  );
};

export default ThemeToggler;
