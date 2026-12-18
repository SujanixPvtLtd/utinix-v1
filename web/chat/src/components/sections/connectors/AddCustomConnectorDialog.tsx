import { Controller, useForm } from "react-hook-form";
import { yupResolver } from "@hookform/resolvers/yup";
import * as yup from "yup";
import Button from "@mui/material/Button";
import Box from "@mui/material/Box";
import MenuItem from "@mui/material/MenuItem";
import TextField from "@mui/material/TextField";
import Dialog from "components/common/Dialog";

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
    <Dialog
      open={open}
      onClose={onClose}
      title="Add custom connector"
      subtitle={
        <Box component="span" sx={{ display: "block", fontSize: 13, lineHeight: 1.5 }}>
          Connect an internal tool that speaks the Model Context Protocol (MCP). Your admin may need to approve it.
        </Box>
      }
      actions={
        <>
          <Button onClick={onClose}>Cancel</Button>
          <Button variant="contained" disabled={formState.isSubmitting} onClick={() => void submit()}>
            Add connector
          </Button>
        </>
      }
    >
      <Controller
        name="name"
        control={control}
        render={({ field, fieldState }) => (
          <TextField {...field} label="Name" placeholder="e.g. Outage management system" error={fieldState.invalid} helperText={fieldState.error?.message} />
        )}
      />
      <Controller
        name="mcpUrl"
        control={control}
        render={({ field, fieldState }) => (
          <TextField {...field} label="Server URL" placeholder="https://mcp.internal/oms" error={fieldState.invalid} helperText={fieldState.error?.message} />
        )}
      />
      <Controller
        name="auth"
        control={control}
        render={({ field }) => (
          <TextField {...field} select label="Authentication">
            <MenuItem value="sso">Single sign-on (OAuth)</MenuItem>
            <MenuItem value="none">None (internal network only)</MenuItem>
          </TextField>
        )}
      />
      <Controller
        name="audience"
        control={control}
        render={({ field }) => (
          <TextField {...field} label="Audience / scope" placeholder="Optional, e.g. billing.read" />
        )}
      />
    </Dialog>
  );
};

export default AddCustomConnectorDialog;
