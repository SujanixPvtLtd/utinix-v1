import { useEffect, useMemo } from "react";
import type { ReactNode } from "react";
import { ThemeProvider as MuiThemeProvider } from "@mui/material/styles";
import CssBaseline from "@mui/material/CssBaseline";
import useMediaQuery from "@mui/material/useMediaQuery";
import { makeTheme } from "theme";
import { useSettings } from "./SettingsProvider";

export const ThemeProvider = ({ children }: { children: ReactNode }): JSX.Element => {
  const { settings } = useSettings();
  const prefersDark = useMediaQuery("(prefers-color-scheme: dark)");

  const effectiveMode: "light" | "dark" =
    settings.themePreset === "system" ? (prefersDark ? "dark" : "light") : settings.themePreset;

  const theme = useMemo(
    () => makeTheme(effectiveMode, settings.fontFamily),
    [effectiveMode, settings.fontFamily],
  );

  useEffect(() => {
    document.documentElement.dataset.theme = effectiveMode;
    document.documentElement.style.setProperty("--font-sans", `"${settings.fontFamily}"`);
    document.documentElement.style.fontSize = `${String((settings.fontSize / 15) * 100)}%`;
  }, [effectiveMode, settings.fontFamily, settings.fontSize]);

  return (
    <MuiThemeProvider theme={theme}>
      <CssBaseline />
      {children}
    </MuiThemeProvider>
  );
};
