import { Outlet } from "react-router";
import Box from "@mui/material/Box";

// Index route: renders within ProjectLayout. Layout owns the breadcrumbs, tabs rail
// and the detail-level header; this page is the frame for the nested tab content.
const ProjectDetailPage = (): JSX.Element => (
  <Box sx={{ px: { xs: 2.5, md: 5 }, py: { xs: 3, md: 4 }, maxWidth: 1280, mx: "auto" }}>
    <Outlet />
  </Box>
);

export default ProjectDetailPage;
