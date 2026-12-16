import IconButton from "@mui/material/IconButton";
import { Icon } from "@iconify/react";
import { useTheme } from "@mui/material/styles";
import { useSettings } from "providers/SettingsProvider";

const ThemeToggler = (): React.ReactElement => {
  const { config, setConfig } = useSettings();
  const muiMode = useTheme().palette.mode;
  const isDark = config.themePreset === "system" ? muiMode === "dark" : config.themePreset === "dark";

  return (
    <IconButton
      onClick={() => {
        setConfig({ themePreset: isDark ? "light" : "dark" });
      }}
      aria-label="Toggle dark mode"
      sx={{ width: 40, height: 40, bgcolor: "var(--color-bg3)", color: "var(--color-text2)", "&:hover": { color: "var(--color-text)", bgcolor: "var(--color-bg3)" } }}
    >
      <Icon
        icon={isDark ? "material-symbols:light-mode-outline-rounded" : "material-symbols:dark-mode-outline-rounded"}
        width={20}
      />
    </IconButton>
  );
};

export default ThemeToggler;
