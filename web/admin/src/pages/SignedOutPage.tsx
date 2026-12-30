// Shown in place of the console while nobody is signed in to it. The username, password and code
// pages are Keycloak's, with the same layout (deploy/keystone/themes/utinix).
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Typography from "@mui/material/Typography";
import { useQuery } from "@tanstack/react-query";
import { apiFetch, needsSignIn, signInUrl } from "../api/client";
// A copy: change deploy/keystone/themes/utinix/login/resources/img/sign-in-art.svg, then copy it here.
import art from "../assets/sign-in-art.svg";
import { Icon } from "../components/Icon";
import { mocksOn } from "../config/capabilities";

/**
 * Asks a console route once, when the console opens, since some pages load nothing by themselves.
 * The route decides: 401 is no session, 403 `console_sign_in_required` a chat session. Any other
 * answer is not about signing in (no permission; 503 with dev identity, where Keystone is off).
 * A session that ends later shows the Sign in button on the page instead (LoadError), so a form
 * keeps what was typed. If the question fails for another reason, the pages show their own errors.
 */
export function useSignIn(): "checking" | "signed-out" | "signed-in" {
  const session = useQuery({
    queryKey: ["session"],
    queryFn: () => apiFetch<unknown>("GET", "/admin/v1/directory"),
    enabled: !mocksOn,
    retry: false,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
  });
  if (session.isLoading) return "checking";
  return needsSignIn(session.error) ? "signed-out" : "signed-in";
}

export function SignedOutPage() {
  return (
    <Box sx={{ minHeight: "100vh", display: "flex", flexDirection: { xs: "column", md: "row" }, bgcolor: "background.default" }}>
      <Box component="header" sx={{ width: { md: "50%" }, p: { xs: 3, md: 5 }, display: "flex", flexDirection: "column", alignItems: { xs: "center", md: "flex-start" }, borderRight: { md: 1 }, borderColor: { md: "divider" } }}>
        <Box sx={{ display: "flex", alignItems: "center", gap: 1.5 }}>
          <Box sx={{ width: 36, height: 36, borderRadius: "9px", bgcolor: "primary.main", color: "primary.contrastText", display: "grid", placeItems: "center" }}><Icon name="u" /></Box>
          <Typography component="span" sx={{ fontSize: 20, fontWeight: 700 }}>Utinix Admin</Typography>
        </Box>
        <Box component="img" src={art} alt="" sx={{ display: { xs: "none", md: "block" }, width: "76%", maxWidth: 560, m: "auto" }} />
      </Box>
      <Box component="main" sx={{ width: { md: "50%" }, flex: { xs: 1, md: "none" }, p: { xs: 3, md: 5 }, display: "flex", flexDirection: "column", alignItems: "center" }}>
        <Box sx={{ width: "100%", maxWidth: 480, my: "auto" }}>
          <Typography variant="h1" sx={{ fontSize: 28, lineHeight: 1.5, mb: 1 }}>Sign in</Typography>
          <Typography sx={{ color: "text.secondary", mb: 4 }}>
            The admin console has its own sign-in, with a code from your authenticator app.
          </Typography>
          <Button variant="contained" fullWidth sx={{ height: 44, fontSize: 16, "&:focus-visible": { outline: "3px solid", outlineColor: "text.primary", outlineOffset: "2px" } }} href={signInUrl()}>
            Sign in
          </Button>
        </Box>
        <Typography variant="body2" sx={{ color: "text.secondary", mt: 5 }}>Trouble signing in? Ask your IT help desk.</Typography>
      </Box>
    </Box>
  );
}
