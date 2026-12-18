import { Box } from "@mui/material";
import type { ButtonHTMLAttributes, ReactNode } from "react";

/** Composer control button: 36px bordered control, `square` for icon-only, `on` for the active state. */
const Cb = ({
  square,
  on,
  quiet,
  children,
  sx,
  ...rest
}: {
  square?: boolean;
  on?: boolean;
  quiet?: boolean;
  children: ReactNode;
  sx?: Record<string, unknown>;
} & ButtonHTMLAttributes<HTMLButtonElement>): JSX.Element => (
  <Box
    component="button"
    type="button"
    {...rest}
    sx={{
      display: "inline-flex",
      alignItems: "center",
      justifyContent: square === true ? "center" : "flex-start",
      gap: "6px",
      height: 36,
      width: square === true ? 36 : undefined,
      p: square === true ? 0 : "0 10px",
      borderRadius: "10px",
      border: "1px solid",
      borderColor: on === true ? "var(--color-primary-l)" : quiet === true ? "transparent" : "var(--color-line)",
      bgcolor: on === true ? "var(--color-primary-l)" : quiet === true ? "transparent" : "var(--color-bg)",
      color: on === true ? "var(--color-primary-t)" : "var(--color-text2)",
      fontWeight: on === true ? 500 : 400,
      fontSize: 13.5,
      fontFamily: "inherit",
      cursor: "pointer",
      "&:hover": { bgcolor: "var(--color-bg2)", color: "var(--color-text)" },
      ...sx,
    }}
  >
    {children}
  </Box>
);


export default Cb;
