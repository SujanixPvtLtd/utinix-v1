/** Shared pieces of the mockup's dialog bodies (app.css `.lst`, `.lr`, `.srch`, `.card.o`). */
export const dialogListSx = {
  border: "1px solid var(--color-line)",
  borderRadius: "14px",
  overflowY: "auto",
} as const;

export const dialogRowSx = {
  display: "flex",
  alignItems: "center",
  gap: "14px",
  p: "14px 18px",
  m: 0,
  fontSize: 15,
  color: "var(--color-text)",
  cursor: "pointer",
  borderBottom: "1px solid var(--color-line)",
  "&:last-of-type": { borderBottom: 0 },
  "& .MuiCheckbox-root, & .MuiRadio-root": { p: 0 },
} as const;

export const dialogSearchSx = {
  display: "flex",
  alignItems: "center",
  gap: 1,
  height: 40,
  px: "14px",
  borderRadius: "20px",
  bgcolor: "var(--color-bg3)",
  color: "var(--color-text2)",
  "& input": { border: 0, outline: "none", background: "transparent", font: "inherit", fontSize: 14, flex: 1, color: "var(--color-text)" },
} as const;

export const dialogCardSx = {
  ...dialogRowSx,
  border: "1px solid var(--color-line)",
  borderRadius: "12px",
  "&:last-of-type": {},
} as const;
