import { useState } from "react";
import { Link as RouterLink, useNavigate, useParams } from "react-router";
import useSWR, { mutate } from "swr";
import { useSnackbar } from "notistack";
import Alert from "@mui/material/Alert";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import FormControl from "@mui/material/FormControl";
import FormHelperText from "@mui/material/FormHelperText";
import InputLabel from "@mui/material/InputLabel";
import MenuItem from "@mui/material/MenuItem";
import Paper from "@mui/material/Paper";
import Select from "@mui/material/Select";
import Stack from "@mui/material/Stack";
import TextField from "@mui/material/TextField";
import Typography from "@mui/material/Typography";
import { Icon } from "@iconify/react";
import PageHeader from "components/common/PageHeader";
import { startForm } from "services/api/tasks";

type FieldSpec = [label: string, control: "text" | "area" | "file" | string[]];
interface WorkflowForm {
  i: number;
  title: string;
  workflowName: string;
  desc: string;
  fields: FieldSpec[];
  nextSteps: string[];
}

const cardSx = {
  p: 3,
  borderRadius: 3,
  border: "1px solid var(--color-line)",
  bgcolor: "var(--color-surface)",
} as const;

const StartWorkflowPage = (): JSX.Element => {
  const { i = "" } = useParams<{ i: string }>();
  const { data, error } = useSWR<WorkflowForm, Error>(i === "" ? null : `/workflows/forms/${i}`);
  const [values, setValues] = useState<Record<string, string>>({});
  const [files, setFiles] = useState<Record<string, string>>({});
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const nav = useNavigate();
  const { enqueueSnackbar } = useSnackbar();

  const set = (k: string, v: string): void => {
    setValues((s) => ({ ...s, [k]: v }));
    setErrors((s) => ({ ...s, [k]: "" }));
  };

  const submit = async (): Promise<void> => {
    if (data === undefined) return;
    const next: Record<string, string> = {};
    for (const [label, control] of data.fields) {
      if (control !== "file" && (values[label] ?? "").trim() === "") next[label] = "This field is required.";
    }
    setErrors(next);
    if (Object.keys(next).length > 0) return;
    setBusy(true);
    try {
      await startForm(Number(i), {
        fields: values,
        attachments: Object.values(files).map((name) => ({ name })),
      });
      await mutate((k: unknown) => typeof k === "string" && k.startsWith("/tasks"));
      enqueueSnackbar("Started · you’ll be told at each step", { variant: "success" });
      void nav("/tasks/started");
    } catch (e: unknown) {
      enqueueSnackbar(e instanceof Error ? e.message : "Could not start the workflow", { variant: "error" });
    } finally {
      setBusy(false);
    }
  };

  return (
    <Box sx={{ px: { xs: 2.5, md: 5 }, py: { xs: 3, md: 4 }, maxWidth: 1080, mx: "auto" }}>
      <PageHeader
        title={data?.title ?? "Start workflow"}
        description={data === undefined ? undefined : `Starts the workflow “${data.workflowName}”.`}
      />
      {error !== undefined && data === undefined && <Alert severity="error">This form could not be found.</Alert>}
      {data !== undefined && (
        <Box
          sx={{
            display: "grid",
            gap: 3,
            gridTemplateColumns: { xs: "1fr", md: "minmax(0, 1fr) 320px" },
            alignItems: "start",
          }}
        >
          <Paper elevation={0} sx={cardSx} component="form" noValidate onSubmit={(e) => { e.preventDefault(); void submit(); }}>
            <Stack spacing={2}>
              {data.fields.map(([label, control], fi) => {
                if (control === "text" || control === "area") {
                  return (
                    <TextField
                      key={label}
                      label={label}
                      required
                      multiline={control === "area"}
                      minRows={control === "area" ? 3 : undefined}
                      value={values[label] ?? ""}
                      onChange={(e) => { set(label, e.target.value); }}
                      error={(errors[label] ?? "") !== ""}
                      helperText={errors[label]}
                    />
                  );
                }
                if (control === "file") {
                  return (
                    <Box key={label}>
                      <Typography variant="body2" sx={{ mb: 0.75, fontWeight: 500 }}>{label}</Typography>
                      <Button
                        component="label"
                        variant="outlined"
                        fullWidth
                        startIcon={<Icon icon="material-symbols:upload-rounded" width={18} />}
                        sx={{ py: 2, borderStyle: "dashed", color: "text.secondary" }}
                      >
                        {files[label] ?? "Drop files or browse"}
                        <input
                          type="file"
                          hidden
                          onChange={(e) => {
                            const name = e.target.files?.[0]?.name ?? "";
                            setFiles((s) => ({ ...s, [label]: name }));
                          }}
                        />
                      </Button>
                    </Box>
                  );
                }
                return (
                  <FormControl key={label} required error={(errors[label] ?? "") !== ""}>
                    <InputLabel id={`sf-${String(fi)}`}>{label}</InputLabel>
                    <Select
                      labelId={`sf-${String(fi)}`}
                      label={label}
                      value={values[label] ?? ""}
                      onChange={(e) => { set(label, e.target.value); }}
                    >
                      {control.map((opt) => (
                        <MenuItem key={opt} value={opt}>{opt}</MenuItem>
                      ))}
                    </Select>
                    {(errors[label] ?? "") !== "" && <FormHelperText>{errors[label]}</FormHelperText>}
                  </FormControl>
                );
              })}
              <Stack direction="row" spacing={1}>
                <Button type="submit" variant="contained" disabled={busy}>Submit</Button>
                <Button component={RouterLink} to="/tasks/start">Cancel</Button>
              </Stack>
            </Stack>
          </Paper>

          <Paper elevation={0} sx={cardSx}>
            <Typography variant="subtitle1" sx={{ fontWeight: 700, mb: 1.5 }}>What happens next</Typography>
            <Stack spacing={1.25}>
              {data.nextSteps.map((s, j) => (
                <Stack key={s} direction="row" spacing={1.25} sx={{ alignItems: "flex-start" }}>
                  <Box
                    sx={{
                      width: 22,
                      height: 22,
                      flex: "none",
                      borderRadius: "50%",
                      bgcolor: "var(--color-bg3)",
                      display: "grid",
                      placeItems: "center",
                      fontSize: 12,
                      fontWeight: 600,
                    }}
                  >
                    {j + 1}
                  </Box>
                  <Typography variant="body2">{s}</Typography>
                </Stack>
              ))}
            </Stack>
            <Typography variant="caption" sx={{ color: "text.secondary", display: "block", mt: 2 }}>
              You can follow it under Tasks → Started by me.
            </Typography>
          </Paper>
        </Box>
      )}
    </Box>
  );
};

export default StartWorkflowPage;
