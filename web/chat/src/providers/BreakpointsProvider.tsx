import { createContext, useContext } from "react";
import type { ReactNode } from "react";
import useMediaQuery from "@mui/material/useMediaQuery";
import { useTheme } from "@mui/material/styles";

interface BreakpointsValue {
  isMobile: boolean;
  isTablet: boolean;
  isDesktop: boolean;
  isRailOnly: boolean;
}

const BreakpointsContext = createContext<BreakpointsValue | null>(null);

export const BreakpointsProvider = ({ children }: { children: ReactNode }): JSX.Element => {
  const theme = useTheme();
  const isRailOnly = useMediaQuery(theme.breakpoints.down(620));
  const isMobile = useMediaQuery(theme.breakpoints.down(900));
  const isTablet = useMediaQuery(theme.breakpoints.between(900, 1200));
  const isDesktop = useMediaQuery(theme.breakpoints.up(1200));

  return (
    <BreakpointsContext.Provider value={{ isMobile, isTablet, isDesktop, isRailOnly }}>
      {children}
    </BreakpointsContext.Provider>
  );
};

export const useBreakpoints = (): BreakpointsValue => {
  const ctx = useContext(BreakpointsContext);
  if (ctx === null) throw new Error("useBreakpoints must be used inside BreakpointsProvider");
  return ctx;
};
