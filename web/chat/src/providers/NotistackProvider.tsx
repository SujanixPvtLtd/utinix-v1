import type { ReactNode } from "react";
import { SnackbarProvider } from "notistack";

export const NotistackProvider = ({ children }: { children: ReactNode }): JSX.Element => (
  <SnackbarProvider
    maxSnack={3}
    anchorOrigin={{ vertical: "bottom", horizontal: "center" }}
    autoHideDuration={4000}
  >
    {children}
  </SnackbarProvider>
);
