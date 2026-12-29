// The split page around sign-in and signed-out: picture on the left, content on the right.
// Keycloak's own pages use the same layout (deploy/keystone/themes/utinix).
import type { ReactNode } from "react";
import Box from "@mui/material/Box";
import Typography from "@mui/material/Typography";
import { brand } from "config";
import art from "../assets/sign-in-art.svg";

/** The page's one button: a comfortable target, and a focus ring that is easy to see. */
export const actionSx = {
  minHeight: 44,
  "&:focus-visible": { outline: "3px solid var(--color-text)", outlineOffset: "2px" },
};

const AuthLayout = ({ title, children }: { title: string; children: ReactNode }): JSX.Element => (
  <Box sx={{ minHeight: "100vh", display: "flex", flexDirection: { xs: "column", md: "row" }, bgcolor: "var(--color-bg)" }}>
    <Box
      component="header"
      sx={{
        width: { md: "50%" },
        p: { xs: 3, md: 5 },
        display: "flex",
        flexDirection: "column",
        alignItems: { xs: "center", md: "flex-start" },
        borderRight: { md: "1px solid var(--color-line)" },
      }}
    >
      <Box sx={{ display: "flex", alignItems: "center", gap: 1.5 }}>
        <Box component="img" src="/favicon.svg" alt="" sx={{ width: 36, height: 36 }} />
        <Typography component="span" sx={{ fontSize: 20, fontWeight: 700 }}>{brand.productName}</Typography>
      </Box>
      <Box component="img" src={art} alt="" sx={{ display: { xs: "none", md: "block" }, width: "76%", maxWidth: 560, m: "auto" }} />
      <Typography sx={{ display: { xs: "none", md: "block" }, alignSelf: "center", color: "text.secondary" }}>
        {brand.tagline}
      </Typography>
    </Box>
    <Box
      component="main"
      sx={{ width: { md: "50%" }, flex: { xs: 1, md: "none" }, p: { xs: 3, md: 5 }, display: "flex", flexDirection: "column", alignItems: "center" }}
    >
      <Box sx={{ width: "100%", maxWidth: 480, my: "auto" }}>
        <Typography component="h1" sx={{ fontSize: 28, fontWeight: 700, lineHeight: 1.5, mb: 1 }}>{title}</Typography>
        {children}
      </Box>
      <Typography variant="body2" sx={{ color: "text.secondary", mt: 5 }}>
        Trouble signing in? Ask your IT help desk.
      </Typography>
    </Box>
  </Box>
);

export default AuthLayout;
