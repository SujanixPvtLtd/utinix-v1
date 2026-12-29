import { useState } from "react";
import { useNavigate } from "react-router";
import useSWR from "swr";
import Button from "@mui/material/Button";
import MenuItem from "@mui/material/MenuItem";
import TextField from "@mui/material/TextField";
import Typography from "@mui/material/Typography";
import { Icon } from "@iconify/react";
import AuthLayout from "layouts/AuthLayout";
import { axiosInstance } from "services/axios/client";
import type { Workspace } from "services/api/types";

const SignInPage = (): JSX.Element => {
  const [picked, setPicked] = useState("");
  const [busy, setBusy] = useState(false);
  const navigate = useNavigate();
  const { data } = useSWR<Workspace[]>("/workspaces");
  const workspaces = data ?? [];
  const ws = picked !== "" ? picked : (workspaces[0]?.id ?? "");

  const signIn = async (): Promise<void> => {
    setBusy(true);
    try {
      if (ws !== "") await axiosInstance.post(`/workspaces/${ws}:switch`);
      void navigate("/", { replace: true });
    } finally {
      setBusy(false);
    }
  };
  return (
    <AuthLayout title="Log in">
      <Typography sx={{ color: "text.secondary", mb: 4 }}>
        Use your office account. New here? Your Utinix administrator sets up your access.
      </Typography>
      {workspaces.length > 0 && (
        <TextField
          select
          size="medium"
          variant="filled"
          label="Workspace"
          value={ws}
          onChange={(e) => {
            setPicked(e.target.value);
          }}
          slotProps={{ input: { disableUnderline: true, sx: { borderRadius: "8px" } } }}
          sx={{ mb: 3 }}
        >
          {workspaces.map((w) => (
            <MenuItem key={w.id} value={w.id}>{w.name}</MenuItem>
          ))}
        </TextField>
      )}
      <Button
        variant="contained"
        size="large"
        fullWidth
        disabled={busy}
        onClick={() => void signIn()}
        startIcon={<Icon icon="material-symbols:key-rounded" width={18} />}
        sx={{ minHeight: 44 }}
      >
        Continue with Workspace SSO
      </Button>
      <Typography variant="body2" sx={{ color: "text.secondary", mt: 2 }}>
        Your organisation manages your password. Resets happen there.
      </Typography>
    </AuthLayout>
  );
};

export default SignInPage;
