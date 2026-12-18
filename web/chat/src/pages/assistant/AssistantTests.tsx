import { useState } from "react";
import { Icon } from "@iconify/react";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import CircularProgress from "@mui/material/CircularProgress";
import IconButton from "@mui/material/IconButton";
import Stack from "@mui/material/Stack";
import TextField from "@mui/material/TextField";
import { Bdg, Callout, Fld, FormDlg, RefTable, SecHead, Sr, ibSx } from "components/sections/assistants/ui";

export interface AsstTest {
  id: string;
  question: string;
  goodAnswer: string;
  result: "pass" | "fail" | "running" | null;
}

export interface AssistantTestsProps {
  tests: AsstTest[];
  onAdd: (question: string, goodAnswer: string) => Promise<void> | void;
  onDelete: (id: string) => void;
  onRun: () => Promise<void> | void;
}

const AssistantTests = ({ tests, onAdd, onDelete, onRun }: AssistantTestsProps): JSX.Element => {
  const [adding, setAdding] = useState(false);
  const [q, setQ] = useState("");
  const [a, setA] = useState("");
  const [running, setRunning] = useState(false);

  const submitAdd = async (): Promise<void> => {
    if (q.trim() === "" || a.trim() === "") return;
    await onAdd(q.trim(), a.trim());
    setQ("");
    setA("");
    setAdding(false);
  };
  const run = async (): Promise<void> => {
    setRunning(true);
    try {
      await onRun();
    } finally {
      setRunning(false);
    }
  };

  const pass = tests.filter((t) => t.result === "pass").length;
  const failing = tests.find((t) => t.result === "fail");

  return (
    <>
      <SecHead
        title="Test questions"
        sub="Run on every publish. A version goes live only if it meets the release gate set by IT (90% correct, no permission leaks)."
      >
        <Button variant="outlined" startIcon={<Icon icon="material-symbols:add-rounded" width={16} />} onClick={() => { setAdding(true); }}>
          Add a question
        </Button>
        <Button variant="contained" disabled={running} startIcon={<Icon icon="material-symbols:play-arrow-outline-rounded" width={16} />} onClick={() => void run()}>
          Run on draft
        </Button>
      </SecHead>
      <Stack direction="row" sx={{ gap: "8px", alignItems: "center", fontSize: 13, mt: "-8px" }}>
        <b>{pass} of {tests.length} passing</b>
        <Box sx={{ flex: 1, maxWidth: 260, height: 6, borderRadius: "3px", bgcolor: "var(--color-line2)", overflow: "hidden" }}>
          <Box
            sx={{
              height: "100%",
              borderRadius: "3px",
              width: `${String(tests.length ? (pass / tests.length) * 100 : 0)}%`,
              bgcolor: pass === tests.length ? "var(--color-ok)" : "var(--color-warn-t)",
            }}
          />
        </Box>
        <Box component="span" sx={{ color: "text.secondary" }}>plus IT’s shared safety tests (118)</Box>
      </Stack>
      <RefTable label="Test questions">
        <thead>
          <tr>
            <th scope="col" style={{ width: "38%" }}>Question</th>
            <th scope="col" style={{ width: "38%" }}>A good answer</th>
            <th scope="col" style={{ width: "14%" }}>Last result</th>
            <th scope="col" style={{ width: "10%" }}><Sr>Actions</Sr></th>
          </tr>
        </thead>
        <tbody>
          {tests.map((t) => (
            <tr key={t.id}>
              <th scope="row">{t.question}</th>
              <td style={{ fontSize: 13 }}>{t.goodAnswer}</td>
              <td>
                {running || t.result === "running" ? (
                  <CircularProgress size={16} aria-label="Running" />
                ) : (
                  <Bdg tone={t.result === "pass" ? "ok" : t.result === "fail" ? "err" : "neutral"}>
                    {t.result === "pass" ? "Pass" : t.result === "fail" ? "Fail" : "Not run"}
                  </Bdg>
                )}
              </td>
              <td className="r">
                <IconButton sx={ibSx} aria-label="Remove test" onClick={() => { onDelete(t.id); }}>
                  <Icon icon="material-symbols:delete-outline-rounded" width={18} />
                </IconButton>
              </td>
            </tr>
          ))}
        </tbody>
      </RefTable>
      {failing !== undefined && !running && (
        <Callout tone="warn" icon="material-symbols:warning-outline-rounded">
          “{failing.question}” fails because the answer isn’t in any document it can search. Add the latest document, or write a curated answer.
        </Callout>
      )}
      <FormDlg open={adding} title="Add a test question" ok="Add" onClose={() => { setAdding(false); }} onOk={() => void submitAdd()}>
        <Fld label="Question" htmlFor="ta1">
          <TextField id="ta1" value={q} autoFocus onChange={(e) => { setQ(e.target.value); }} />
        </Fld>
        <Fld label="What a good answer says" htmlFor="ta2">
          <TextField
            id="ta2"
            multiline
            minRows={3}
            value={a}
            placeholder="The facts that must be there, and the source"
            onChange={(e) => { setA(e.target.value); }}
          />
        </Fld>
      </FormDlg>
    </>
  );
};

export default AssistantTests;
