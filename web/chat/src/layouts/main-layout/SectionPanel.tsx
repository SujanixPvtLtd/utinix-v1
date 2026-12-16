import { NavLink, useLocation } from "react-router";
import Box from "@mui/material/Box";
import Divider from "@mui/material/Divider";
import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";
import SimpleBar from "simplebar-react";
import "simplebar-react/dist/simplebar.min.css";
import { sitemap } from "routes/sitemap";
import { brand } from "config";

const SectionPanel = (): JSX.Element => {
  const { pathname } = useLocation();

  return (
    <Box
      aria-label="Section navigation"
      sx={{
        width: 272,
        flexShrink: 0,
        bgcolor: "var(--color-bg2)",
        borderRight: "1px solid var(--color-line)",
        display: { xs: "none", md: "flex" },
        flexDirection: "column",
        position: "sticky",
        top: 0,
        height: "100vh",
      }}
    >
      <Box sx={{ p: 2.5, pb: 1.5 }}>
        <Typography sx={{ fontSize: 18, fontWeight: 700 }}>{brand.productName}</Typography>
        <Typography variant="caption" sx={{ color: "text.secondary" }}>{brand.productWorkspace}</Typography>
      </Box>
      <Divider />
      <SimpleBar style={{ flex: 1, padding: 12 }}>
        <Stack spacing={1.5}>
          {sitemap.map((group) => (
            <Box key={group.id}>
              <Typography
                variant="overline"
                sx={{
                  color: "text.secondary",
                  px: 1,
                  display: "block",
                  mb: 0.5,
                }}
              >
                {group.label}
              </Typography>
              <Stack spacing={0.25}>
                {group.items.map((item) => (
                  <NavLink
                    key={item.key}
                    to={item.path}
                    end={item.path === "/"}
                    style={({ isActive }) => ({
                      display: "flex",
                      alignItems: "center",
                      gap: 10,
                      padding: "8px 12px",
                      borderRadius: 10,
                      fontSize: 14,
                      fontWeight: isActive ? 600 : 500,
                      textDecoration: "none",
                      color: isActive ? "var(--color-primary-t)" : "var(--color-text)",
                      backgroundColor: isActive ? "var(--color-primary-l)" : "transparent",
                    })}
                  >
                    {item.label}
                  </NavLink>
                ))}
              </Stack>
            </Box>
          ))}
        </Stack>
      </SimpleBar>
    </Box>
  );
};

export default SectionPanel;
