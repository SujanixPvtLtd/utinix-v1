import { createTheme, type Theme } from "@mui/material/styles";
import { buildPalette } from "./palette";
import { buildTypography } from "./typography";
import { shape } from "./shape";
import { buildComponents } from "./components";

export const makeTheme = (mode: "light" | "dark", fontFamily?: string): Theme =>
  createTheme({
    palette: buildPalette(mode),
    typography: buildTypography(fontFamily),
    shape,
    shadows: [
      "none",
      "0 1px 1px rgba(16, 24, 40, 0.05)",
      "0 2px 4px rgba(16, 24, 40, 0.08)",
      "0 4px 8px rgba(16, 24, 40, 0.08)",
      "0 6px 12px rgba(16, 24, 40, 0.10)",
      "0 8px 16px rgba(16, 24, 40, 0.10)",
      "0 10px 20px rgba(16, 24, 40, 0.12)",
      "0 12px 24px rgba(16, 24, 40, 0.14)",
      "0 14px 28px rgba(16, 24, 40, 0.16)",
      "0 16px 32px rgba(16, 24, 40, 0.18)",
      "0 18px 36px rgba(16, 24, 40, 0.20)",
      "0 20px 40px rgba(16, 24, 40, 0.22)",
      "0 22px 44px rgba(16, 24, 40, 0.24)",
      "0 24px 48px rgba(16, 24, 40, 0.26)",
      "0 26px 52px rgba(16, 24, 40, 0.28)",
      "0 28px 56px rgba(16, 24, 40, 0.30)",
      "0 30px 60px rgba(16, 24, 40, 0.32)",
      "0 32px 64px rgba(16, 24, 40, 0.34)",
      "0 34px 68px rgba(16, 24, 40, 0.36)",
      "0 36px 72px rgba(16, 24, 40, 0.38)",
      "0 38px 76px rgba(16, 24, 40, 0.40)",
      "0 40px 80px rgba(16, 24, 40, 0.42)",
      "0 42px 84px rgba(16, 24, 40, 0.44)",
      "0 44px 88px rgba(16, 24, 40, 0.46)",
      "0 46px 92px rgba(16, 24, 40, 0.48)",
    ],
    components: buildComponents(),
  });
