import { useEffect } from "react";
import { Outlet, useLocation } from "react-router";
import { AuthProvider } from "providers/AuthProvider";
import { BreakpointsProvider } from "providers/BreakpointsProvider";

const App = (): JSX.Element => {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);

  return (
    <AuthProvider>
      <BreakpointsProvider>
        <Outlet />
      </BreakpointsProvider>
    </AuthProvider>
  );
};

export default App;
