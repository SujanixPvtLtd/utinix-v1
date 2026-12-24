import type { TypographyVariantsOptions as TypographyOptions } from "@mui/material/styles";

// Self-hosted in src/fonts.ts. The Indic faces follow the chosen font, so Hindi and Odia text
// render in Noto whichever UI font the user picks (MR-38).
export const INDIC_FALLBACK = '"Noto Sans Devanagari", "Noto Sans Oriya"';

export const buildTypography = (fontFamily = "Noto Sans"): TypographyOptions => ({
  fontFamily: `"${fontFamily}", ${INDIC_FALLBACK}, ui-sans-serif, system-ui, -apple-system, "Segoe UI", Roboto, sans-serif`,
  htmlFontSize: 16,
  fontSize: 14,
  fontWeightRegular: 400,
  fontWeightMedium: 500,
  fontWeightBold: 700,
  h1: { fontSize: "2.25rem", fontWeight: 700, lineHeight: 1.15, letterSpacing: "-0.01em" },
  h2: { fontSize: "1.75rem", fontWeight: 700, lineHeight: 1.2, letterSpacing: "-0.005em" },
  h3: { fontSize: "1.375rem", fontWeight: 700, lineHeight: 1.25 },
  h4: { fontSize: "1.125rem", fontWeight: 700, lineHeight: 1.3 },
  h5: { fontSize: "1rem", fontWeight: 700, lineHeight: 1.35 },
  h6: { fontSize: "0.875rem", fontWeight: 700, lineHeight: 1.4 },
  subtitle1: { fontSize: "0.9375rem", fontWeight: 600, lineHeight: 1.45 },
  subtitle2: { fontSize: "0.8125rem", fontWeight: 600, lineHeight: 1.4 },
  body1: { fontSize: "0.9375rem", lineHeight: 1.55 },
  body2: { fontSize: "0.875rem", lineHeight: 1.5 },
  caption: { fontSize: "0.75rem", lineHeight: 1.4, letterSpacing: "0.005em" },
  button: { fontSize: "0.875rem", fontWeight: 600, textTransform: "none", letterSpacing: "0.005em" },
  overline: { fontSize: "0.6875rem", fontWeight: 600, textTransform: "uppercase", letterSpacing: "0.06em" },
});
