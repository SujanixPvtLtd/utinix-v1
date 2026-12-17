import type { Components, Theme } from "@mui/material/styles";

export const MuiPaper: Components<Theme>["MuiPaper"] = {
  defaultProps: { elevation: 0 },
  styleOverrides: {
    root: {
      backgroundImage: "none",
    },
    rounded: {
      borderRadius: 14,
    },
  },
};
