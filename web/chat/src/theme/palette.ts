import type { PaletteOptions } from "@mui/material/styles";
import { utinixColors, utinixColorsDark } from "@utinix/design";

export const buildPalette = (mode: "light" | "dark"): PaletteOptions => {
  const t = mode === "dark" ? utinixColorsDark : utinixColors;
  return {
    mode,
    primary: {
      main: t.primary,
      light: t.primaryL,
      dark: t.primaryD,
      contrastText: t.onPrimary,
    },
    secondary: {
      main: t.secondary,
      light: t.secondaryL,
      dark: t.secondaryT,
      contrastText: "#FFFFFF",
    },
    error: {
      main: t.errT,
      light: t.errL,
      dark: t.errT,
      contrastText: "#FFFFFF",
    },
    warning: {
      main: t.warnT,
      light: t.warnL,
      dark: t.warnT,
      contrastText: "#FFFFFF",
    },
    success: {
      main: t.ok,
      light: t.okL,
      dark: t.okT,
      contrastText: "#FFFFFF",
    },
    info: {
      main: t.chart4,
      light: t.primaryL,
      dark: t.chart4,
      contrastText: "#FFFFFF",
    },
    background: { default: t.bg, paper: t.surface },
    text: { primary: t.text, secondary: t.text2, disabled: t.mute },
    divider: t.line,
  };
};
