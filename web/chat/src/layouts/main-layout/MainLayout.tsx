import { Outlet } from "react-router";
import Box from "@mui/material/Box";
import Rail from "./Rail";
import SectionPanel from "./SectionPanel";
import Topbar from "./Topbar";

const MainLayout = (): JSX.Element => (
  <Box sx={{ display: "flex", minHeight: "100vh", bgcolor: "var(--color-bg)" }}>
    <Rail />
    <SectionPanel />
    <Box component="main" sx={{ flex: 1, display: "flex", flexDirection: "column", minWidth: 0 }}>
      <Topbar />
      <Box sx={{ flex: 1, minHeight: 0, overflow: "auto" }}>
        <Outlet />
      </Box>
    </Box>
  </Box>
);

export default MainLayout;
