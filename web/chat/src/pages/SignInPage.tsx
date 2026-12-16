import { useState } from "react";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import FormControl from "@mui/material/FormControl";
import InputLabel from "@mui/material/InputLabel";
import MenuItem from "@mui/material/MenuItem";
import Paper from "@mui/material/Paper";
import Select from "@mui/material/Select";
import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";
import { Icon } from "@iconify/react";
import { brand } from "config";

const workspaces = [
  { id: "billing", name: "Billing Operations" },
  { id: "field", name: "Field Operations" },
  { id: "it", name: "IT & Systems" },
  { id: "rev", name: "Revenue & Collections" },
];

const SignInPage = (): JSX.Element => {
  const [ws, setWs] = useState("billing");
  return (
    <Box
      sx={{
        minHeight: "100vh",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        bgcolor: "var(--color-bg)",
        p: 3,
      }}
    >
      <Paper
        elevation={0}
        sx={{
          p: 5,
          borderRadius: 4,
          width: "100%",
          maxWidth: 440,
          border: "1px solid var(--color-line)",
          bgcolor: "var(--color-surface)",
        }}
      >
        <Stack alignItems="center" spacing={2.5}>
          <Box
            sx={{
              width: 56,
              height: 56,
              borderRadius: 3,
              bgcolor: "var(--color-primary)",
              color: "var(--color-on-primary)",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <Icon icon="material-symbols:bolt-rounded" width={30} />
          </Box>
          <Typography variant="h5" sx={{ fontWeight: 700 }}>{brand.productName}</Typography>
          <Typography variant="body2" sx={{ color: "text.secondary", textAlign: "center" }}>
            Sign in with your workspace SSO account.
          </Typography>
          <FormControl fullWidth>
            <InputLabel>Workspace</InputLabel>
            <Select label="Workspace" value={ws} onChange={(e) => setWs(e.target.value)}>
              {workspaces.map((w) => (
                <MenuItem key={w.id} value={w.id}>{w.name}</MenuItem>
              ))}
            </Select>
          </FormControl>
          <Button
            variant="contained"
            size="large"
            fullWidth
            startIcon={<Icon icon="material-symbols:key-rounded" width={18} />}
          >
            Continue with Workspace SSO
          </Button>
          <Typography variant="caption" sx={{ color: "text.secondary", textAlign: "center" }}>
            Your profile is managed by Azure AD. Password resets happen there.
          </Typography>
        </Stack>
      </Paper>
    </Box>
  );
};

export default SignInPage;
