import { Link as RouterLink } from "react-router";
import Button from "@mui/material/Button";
import Typography from "@mui/material/Typography";
import AuthLayout from "layouts/AuthLayout";

const SignOutPage = (): JSX.Element => (
  <AuthLayout title="You've been signed out">
    <Typography sx={{ color: "text.secondary", mb: 4 }}>
      For security, Utinix AI cleared your session cookie on this device.
    </Typography>
    <Button component={RouterLink} to="/sign-in" variant="contained" size="large" fullWidth sx={{ minHeight: 44 }}>
      Sign in again
    </Button>
  </AuthLayout>
);

export default SignOutPage;
