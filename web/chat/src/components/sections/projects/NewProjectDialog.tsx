import { Controller, useForm } from "react-hook-form";
import { yupResolver } from "@hookform/resolvers/yup";
import * as yup from "yup";
import Button from "@mui/material/Button";
import FormControl from "@mui/material/FormControl";
import FormControlLabel from "@mui/material/FormControlLabel";
import FormLabel from "@mui/material/FormLabel";
import Radio from "@mui/material/Radio";
import RadioGroup from "@mui/material/RadioGroup";
import TextField from "@mui/material/TextField";
import Dialog from "components/common/Dialog";
import { useAuth } from "providers/AuthProvider";

export interface NewProjectFormValues {
  name: string;
  desc: string;
  visibility: "invited" | "workspace";
}

export interface NewProjectDialogProps {
  open: boolean;
  onClose: () => void;
  onCreate: (values: NewProjectFormValues) => Promise<void> | void;
}

const schema = yup.object({
  name: yup.string().trim().required("Name is required").max(80),
  desc: yup.string().trim().max(240).default(""),
  visibility: yup
    .mixed<NewProjectFormValues["visibility"]>()
    .oneOf(["invited", "workspace"])
    .required()
    .default("invited"),
});

const NewProjectDialog = ({ open, onClose, onCreate }: NewProjectDialogProps): JSX.Element => {
  const { control, handleSubmit, formState, reset } = useForm<NewProjectFormValues>({
    resolver: yupResolver(schema),
    defaultValues: { name: "", desc: "", visibility: "invited" },
  });

  const { workspaces, activeWorkspaceId } = useAuth();
  const workspaceName = workspaces.find((w) => w.id === activeWorkspaceId)?.name ?? "the workspace";

  const submit = handleSubmit(async (values) => {
    await onCreate(values);
    reset();
    onClose();
  });

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title="Create a project"
      actions={
        <>
          <Button onClick={onClose}>Cancel</Button>
          <Button variant="contained" onClick={() => void submit()} disabled={formState.isSubmitting}>
            Create project
          </Button>
        </>
      }
    >
      <Controller
        name="name"
        control={control}
        render={({ field, fieldState }) => (
          <TextField
            {...field}
            label="Name"
            placeholder="e.g. Q4 tariff petition"
            autoFocus
            error={fieldState.invalid}
            helperText={fieldState.error?.message}
          />
        )}
      />
      <Controller
        name="desc"
        control={control}
        render={({ field }) => (
          <TextField
            {...field}
            label="What is it about?"
            placeholder="Helps Utinix AI and your teammates understand the goal"
            multiline
            minRows={3}
          />
        )}
      />
      <Controller
        name="visibility"
        control={control}
        render={({ field }) => (
          <FormControl sx={{ gap: "6px" }}>
            <FormLabel id="np-visibility">Who can access it</FormLabel>
            <RadioGroup {...field} aria-labelledby="np-visibility">
              <FormControlLabel value="invited" control={<Radio size="small" />} label="Only people I invite" />
              <FormControlLabel value="workspace" control={<Radio size="small" />} label={`Everyone in ${workspaceName}`} />
            </RadioGroup>
          </FormControl>
        )}
      />
    </Dialog>
  );
};

export default NewProjectDialog;
