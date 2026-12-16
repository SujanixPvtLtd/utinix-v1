import { useState } from "react";
import { useNavigate, useParams } from "react-router";
import useSWR from "swr";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import FormControl from "@mui/material/FormControl";
import InputLabel from "@mui/material/InputLabel";
import MenuItem from "@mui/material/MenuItem";
import Paper from "@mui/material/Paper";
import Select from "@mui/material/Select";
import Stack from "@mui/material/Stack";
import TextField from "@mui/material/TextField";
import Typography from "@mui/material/Typography";
import PageHeader from "components/common/PageHeader";

type FieldSpec = [label: string, control: "text" | "area" | "file" | string[]];
interface WorkflowForm {
  i: number;
  title: string;
  desc: string;
  fields: FieldSpec[];
  nextSteps: string[];
}

const StartWorkflowPage = (): JSX.Element => {
  const { i = "" } = useParams<{ i: string }>();
  const { data } = useSWR<WorkflowForm>(i === "" ? null : `/workflows/forms/${i}`);
  const [values, setValues] = useState<Record<string, string>>({});
  const nav = useNavigate();

  const set = (k: string, v: string): void => setValues((s) => ({ ...s, [k]: v }));

  const submit = async (): Promise<void> => {
    await fetch(`/api/v1/workflows/forms/${i}:start`, {
      method: "POST",
      credentials: "include",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ fields: values, attachments: [] }),
    });
    nav("/tasks/started");
  };

  return (
    <Box sx={{ px: { xs: 2.5, md: 5 }, py: { xs: 3, md: 4 }, maxWidth: 760, mx: "auto" }}>
      <PageHeader title={data?.title ?? "Start workflow"} description={data?.desc} />
      <Paper elevation={0} sx={{ p: 3, borderRadius: 3, border: "1px solid var(--color-line)", bgcolor: "var(--color-surface)" }}>
        <Stack spacing={2}>
          {(data?.fields ?? []).map(([label, control], idx) => {
            if (control === "text") {
              return (
                <TextField
                  key={idx}
                  label={label}
                  value={values[label] ?? ""}
                  onChange={(e) => set(label, e.target.value)}
                />
              );
            }
            if (control === "area") {
              return (
                <TextField
                  key={idx}
                  label={label}
                  multiline
                  minRows={4}
                  value={values[label] ?? ""}
                  onChange={(e) => set(label, e.target.value)}
                />
              );
            }
            if (control === "file") {
              return (
                <Button
                  key={idx}
                  variant="outlined"
                  component="label"
                  sx={{ alignSelf: "flex-start" }}
                >
                  Attach {label}
                  <input type="file" hidden />
                </Button>
              );
            }
            return (
              <FormControl key={idx}>
                <InputLabel>{label}</InputLabel>
                <Select
                  label={label}
                  value={values[label] ?? ""}
                  onChange={(e) => set(label, String(e.target.value))}
                >
                  {control.map((opt) => (
                    <MenuItem key={opt} value={opt}>{opt}</MenuItem>
                  ))}
                </Select>
              </FormControl>
            );
          })}
        </Stack>
        {data !== undefined && data.nextSteps.length > 0 && (
          <Box sx={{ mt: 3, p: 2, borderRadius: 2, bgcolor: "var(--color-bg2)" }}>
            <Typography variant="caption" sx={{ color: "text.secondary" }}>Next steps</Typography>
            <Typography variant="body2" sx={{ mt: 0.5 }}>
              {data.nextSteps.join(" → ")}
            </Typography>
          </Box>
        )}
        <Stack direction="row" justifyContent="flex-end" sx={{ mt: 3 }}>
          <Button variant="contained" onClick={() => void submit()}>
            Start workflow
          </Button>
        </Stack>
      </Paper>
    </Box>
  );
};

export default StartWorkflowPage;
