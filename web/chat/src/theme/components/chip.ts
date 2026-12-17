import type { Components, Theme } from "@mui/material/styles";

export const MuiChip: Components<Theme>["MuiChip"] = {
  defaultProps: { size: "small" },
  styleOverrides: {
    root: {
      borderRadius: 999,
      fontWeight: 500,
    },
  },
};
