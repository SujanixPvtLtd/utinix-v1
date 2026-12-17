import type { Components, Theme } from "@mui/material/styles";
import { MuiButton } from "./button";
import { MuiPaper } from "./paper";
import { MuiTextField, MuiOutlinedInput } from "./textfield";
import { MuiChip } from "./chip";

export const buildComponents = (): Components<Theme> => ({
  MuiButton,
  MuiPaper,
  MuiTextField,
  MuiOutlinedInput,
  MuiChip,
  MuiCssBaseline: {
    styleOverrides: {
      "html, body, #root": {
        height: "100%",
        margin: 0,
        padding: 0,
      },
    },
  },
  MuiTooltip: {
    styleOverrides: {
      tooltip: {
        borderRadius: 8,
        fontSize: 12,
      },
    },
  },
  MuiDialog: {
    styleOverrides: {
      paper: {
        borderRadius: 16,
      },
    },
  },
  MuiDrawer: {
    styleOverrides: {
      paper: {
        borderRadius: 0,
      },
    },
  },
  MuiCard: {
    defaultProps: { elevation: 0 },
    styleOverrides: {
      root: {
        borderRadius: 14,
      },
    },
  },
});
