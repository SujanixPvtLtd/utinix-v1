import { useState } from "react";
import { Link as RouterLink, useNavigate, useParams } from "react-router";
import useSWR, { mutate } from "swr";
import { useSnackbar } from "notistack";
import Alert from "@mui/material/Alert";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import FormHelperText from "@mui/material/FormHelperText";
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
  p: "18px",
  borderRadius: "14px",
  border: "1px solid var(--color-line)",
  bgcolor: "var(--color-surface)",
} as const;
const labelSx = { fontSize: 13, fontWeight: 600, color: "text.primary", display: "block" } as const;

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
    const all: Record<string, string> = { ...values };
    for (const [label, control] of data.fields) {
      if (Array.isArray(control) && (all[label] ?? "") === "") all[label] = control[0] ?? "";
      if (control !== "file" && (all[label] ?? "").trim() === "") next[label] = "This field is required.";
    }
    setErrors(next);
    if (Object.keys(next).length > 0) return;
    setBusy(true);
    try {
      await startForm(Number(i), {
        fields: all,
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
    <Box sx={{ px: { xs: 2.5, md: 5 }, py: { xs: 3, md: 4 }, maxWidth: 1280, mx: "auto", "& > :first-of-type": { mb: 3 } }}>
      <PageHeader
        title={data?.title ?? "Start workflow"}
        description={data === undefined ? undefined : `Starts the workflow “${data.workflowName}”.`}
      />
      {error !== undefined && data === undefined && <Alert severity="error">This form could not be found.</Alert>}
      {data !== undefined && (
        <Box
          sx={{
            display: "grid",
            gap: "24px",
            gridTemplateColumns: { xs: "1fr", md: "minmax(0, 999fr) minmax(320px, 1fr)" },
            alignItems: "start",
          }}
        >
          <Paper elevation={0} sx={cardSx} component="form" noValidate onSubmit={(e) => { e.preventDefault(); void submit(); }}>
            <Stack spacing="12px">
              {data.fields.map(([label, control], fi) => {
                if (control === "text" || control === "area") {
                  return (
                    <Box key={label}>
                    <Typography component="label" htmlFor={`sf-${String(fi)}`} sx={{ ...labelSx, mb: "6px" }}>{label}</Typography>
                    <TextField
                      id={`sf-${String(fi)}`}
                      fullWidth
                      multiline={control === "area"}
                      minRows={control === "area" ? 3 : undefined}
                      value={values[label] ?? ""}
                      onChange={(e) => { set(label, e.target.value); }}
                      error={(errors[label] ?? "") !== ""}
                      helperText={errors[label]}
                    />
                    </Box>
                  );
                }
                if (control === "file") {
                  return (
                    <Box key={label}>
                      <Typography sx={{ ...labelSx, mb: "6px" }}>{label}</Typography>
                      <Button
                        component="label"
                        variant="outlined"
                        fullWidth
                        startIcon={<Icon icon="material-symbols:upload-rounded" width={18} />}
                        sx={{ py: "16px", borderStyle: "dashed", borderWidth: "1.5px", borderRadius: "12px", borderColor: "var(--color-line2)", color: "text.secondary", fontSize: 13, fontWeight: 400 }}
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
                  <Box key={label}>
                    <Typography component="label" id={`sf-${String(fi)}-l`} sx={{ ...labelSx, mb: "6px" }}>{label}</Typography>
                    <Select
                      fullWidth
                      error={(errors[label] ?? "") !== ""}
                      slotProps={{ input: { "aria-labelledby": `sf-${String(fi)}-l` } }}
                      value={values[label] ?? control[0] ?? ""}
                      onChange={(e) => { set(label, e.target.value); }}
                    >
                      {control.map((opt) => (
                        <MenuItem key={opt} value={opt}>{opt}</MenuItem>
                      ))}
                    </Select>
                    {(errors[label] ?? "") !== "" && <FormHelperText error>{errors[label]}</FormHelperText>}
                  </Box>
                );
              })}
              <Stack direction="row" spacing={1} sx={{ pt: "4px" }}>
                <Button type="submit" variant="contained" disabled={busy}>Submit</Button>
                <Button component={RouterLink} to="/tasks/start" color="inherit">Cancel</Button>
              </Stack>
            </Stack>
          </Paper>

          <Paper elevation={0} sx={{ ...cardSx, border: 0, bgcolor: "var(--color-bg2)" }}>
            <Typography sx={{ fontWeight: 600, fontSize: 16, mb: "8px" }}>What happens next</Typography>
            <Stack spacing="8px">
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
                  <Typography sx={{ fontSize: 13 }}>{s}</Typography>
                </Stack>
              ))}
            </Stack>
            <Typography sx={{ color: "text.secondary", display: "block", mt: "8px", fontSize: 12 }}>
              You can follow it under Tasks → Started by me.
            </Typography>
          </Paper>
        </Box>
      )}
    </Box>
  );
};

export default StartWorkflowPage;
