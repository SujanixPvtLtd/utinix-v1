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

  const submit = handleSubmit(async (values) => {
    await onCreate(values);
    reset();
    onClose();
  });

  return (
    <Dialog open={open} onClose={onClose} fullWidth maxWidth="sm">
      <DialogTitle sx={{ fontWeight: 700 }}>New project</DialogTitle>
      <DialogContent>
        <Stack component="form" spacing={2} sx={{ mt: 1 }} onSubmit={(e) => void submit(e)}>
          <Controller
            name="name"
            control={control}
            render={({ field, fieldState }) => (
              <TextField
                {...field}
                label="Name"
                placeholder="Billing Rule Review"
                fullWidth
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
                label="Description"
                placeholder="Short summary your teammates will see"
                multiline
                minRows={3}
                fullWidth
              />
            )}
          />
          <Controller
            name="visibility"
            control={control}
            render={({ field }) => (
              <FormControl fullWidth>
                <InputLabel>Visibility</InputLabel>
                <Select {...field} label="Visibility">
                  <MenuItem value="invited">Invited people only</MenuItem>
                  <MenuItem value="workspace">Everyone in the workspace</MenuItem>
                </Select>
              </FormControl>
            )}
          />
        </Stack>
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose}>Cancel</Button>
        <Button
          variant="contained"
          onClick={() => void submit()}
          disabled={formState.isSubmitting}
        >
          Create project
        </Button>
      </DialogActions>
    </Dialog>
  );
};

export default NewProjectDialog;
