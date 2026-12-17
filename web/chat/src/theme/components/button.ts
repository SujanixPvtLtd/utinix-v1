import type { Components, Theme } from "@mui/material/styles";

export const MuiButton: Components<Theme>["MuiButton"] = {
  defaultProps: {
    disableElevation: true,
  },
  styleOverrides: {
    root: ({ theme, ownerState }) => ({
      borderRadius: 10,
      paddingInline: theme.spacing(1.75),
      paddingBlock: theme.spacing(0.875),
      fontWeight: 600,
      ...(ownerState.variant === "contained" && ownerState.color === "primary" && {
        color: theme.palette.primary.contrastText,
        "&:hover": { backgroundColor: theme.palette.primary.dark },
      }),
    }),
    outlined: {
      borderWidth: 1.5,
      "&:hover": { borderWidth: 1.5 },
    },
  },
};
