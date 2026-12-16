import { Outlet } from "react-router";
import Box from "@mui/material/Box";

const KnowledgeDetailPage = (): JSX.Element => (
  <Box sx={{ px: { xs: 2.5, md: 5 }, py: { xs: 3, md: 4 }, maxWidth: 1280, mx: "auto" }}>
    <Outlet />
  </Box>
);

export default KnowledgeDetailPage;
