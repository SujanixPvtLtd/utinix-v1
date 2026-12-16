import { Controller, useForm } from "react-hook-form";
import { yupResolver } from "@hookform/resolvers/yup";
import * as yup from "yup";
import Button from "@mui/material/Button";
import Dialog from "@mui/material/Dialog";
import DialogActions from "@mui/material/DialogActions";
import DialogContent from "@mui/material/DialogContent";
import DialogTitle from "@mui/material/DialogTitle";
import FormControl from "@mui/material/FormControl";
import InputLabel from "@mui/material/InputLabel";
import MenuItem from "@mui/material/MenuItem";
import Select from "@mui/material/Select";
import Stack from "@mui/material/Stack";
import TextField from "@mui/material/TextField";

export interface CustomConnectorValues {
  name: string;
  mcpUrl: string;
  auth: "sso" | "none";
  audience: string;
}

export interface AddCustomConnectorDialogProps {
  open: boolean;
  onClose: () => void;
  onCreate: (values: CustomConnectorValues) => Promise<void> | void;
}

const schema = yup.object({
  name: yup.string().trim().required().max(60),
  mcpUrl: yup.string().trim().url().required(),
  auth: yup.mixed<"sso" | "none">().oneOf(["sso", "none"]).required(),
  audience: yup.string().trim().default(""),
});

const AddCustomConnectorDialog = ({ open, onClose, onCreate }: AddCustomConnectorDialogProps): JSX.Element => {
  const { control, handleSubmit, formState, reset } = useForm<CustomConnectorValues>({
    resolver: yupResolver(schema),
    defaultValues: { name: "", mcpUrl: "", auth: "sso", audience: "" },
  });

  const submit = handleSubmit(async (v) => {
    await onCreate(v);
    reset();
    onClose();
  });

  return (
    <Dialog open={open} onClose={onClose} fullWidth maxWidth="sm">
      <DialogTitle sx={{ fontWeight: 700 }}>Add custom MCP connector</DialogTitle>
      <DialogContent>
        <Stack spacing={2} sx={{ mt: 1 }}>
          <Controller
            name="name"
            control={control}
            render={({ field, fieldState }) => (
              <TextField {...field} label="Display name" fullWidth error={fieldState.invalid} helperText={fieldState.error?.message} />
            )}
          />
          <Controller
            name="mcpUrl"
            control={control}
            render={({ field, fieldState }) => (
              <TextField {...field} label="MCP server URL" placeholder="https://mcp.example.internal" fullWidth error={fieldState.invalid} helperText={fieldState.error?.message} />
            )}
          />
          <Controller
            name="auth"
            control={control}
            render={({ field }) => (
              <FormControl fullWidth>
                <InputLabel id="cc-auth">Authentication</InputLabel>
                <Select {...field} labelId="cc-auth" label="Authentication">
                  <MenuItem value="sso">Workspace SSO</MenuItem>
                  <MenuItem value="none">No authentication</MenuItem>
                </Select>
              </FormControl>
            )}
          />
          <Controller
            name="audience"
            control={control}
            render={({ field }) => (
              <TextField {...field} label="Audience / scope" placeholder="Optional, e.g. billing.read" fullWidth />
            )}
          />
        </Stack>
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose}>Cancel</Button>
        <Button variant="contained" disabled={formState.isSubmitting} onClick={() => void submit()}>
          Add connector
        </Button>
      </DialogActions>
    </Dialog>
  );
};

export default AddCustomConnectorDialog;
