import { Link as RouterLink } from "react-router";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Paper from "@mui/material/Paper";
import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";
import { Icon } from "@iconify/react";

const SignOutPage = (): JSX.Element => (
  <Box sx={{ minHeight: "100vh", display: "flex", alignItems: "center", justifyContent: "center", p: 3, bgcolor: "var(--color-bg)" }}>
    <Paper elevation={0} sx={{ p: 5, borderRadius: 4, width: "100%", maxWidth: 420, border: "1px solid var(--color-line)", bgcolor: "var(--color-surface)" }}>
      <Stack spacing={2.5} sx={{ alignItems: "center" }}>
        <Icon icon="material-symbols:logout-rounded" width={48} />
        <Typography variant="h5" component="h1" sx={{ fontWeight: 700 }}>
          You&apos;ve been signed out
        </Typography>
        <Typography variant="body2" sx={{ color: "text.secondary", textAlign: "center" }}>
          For security, Utinix AI cleared your session cookie on this device.
        </Typography>
        <Button component={RouterLink} to="/sign-in" variant="contained" fullWidth>
          Sign in again
        </Button>
      </Stack>
    </Paper>
  </Box>
);

export default SignOutPage;
