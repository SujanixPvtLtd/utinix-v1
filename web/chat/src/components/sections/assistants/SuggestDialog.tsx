import { useState } from "react";
import { useSnackbar } from "notistack";
import Button from "@mui/material/Button";
import Checkbox from "@mui/material/Checkbox";
import Dialog from "@mui/material/Dialog";
import DialogActions from "@mui/material/DialogActions";
import DialogContent from "@mui/material/DialogContent";
import DialogTitle from "@mui/material/DialogTitle";
import FormControlLabel from "@mui/material/FormControlLabel";
import MenuItem from "@mui/material/MenuItem";
import Stack from "@mui/material/Stack";
import TextField from "@mui/material/TextField";
import Typography from "@mui/material/Typography";
import { Fld } from "components/sections/assistants/ui";
import { suggestAssistantChange } from "services/api/assistants";

const SuggestDialog = ({
  target,
  onClose,
}: {
  target: { id: string; name: string; ownerName?: string } | null;
  onClose: () => void;
}): JSX.Element => {
  const { enqueueSnackbar } = useSnackbar();
  const [kind, setKind] = useState("A document is missing or out of date");
  const [details, setDetails] = useState("");
  const [attach, setAttach] = useState(false);
  const owner = target?.ownerName ?? "the owner";
  const send = async (): Promise<void> => {
    if (target === null) return;
    try {
      await suggestAssistantChange(target.id, { kind, details: details.trim(), attachDocument: attach });
      enqueueSnackbar(`Sent to ${owner}`, { variant: "success" });
      setDetails("");
      setAttach(false);
      onClose();
    } catch {
      enqueueSnackbar("Could not send the suggestion", { variant: "error" });
    }
  };
  return (
    <Dialog open={target !== null} onClose={onClose} fullWidth maxWidth="xs" slotProps={{ paper: { sx: { borderRadius: "18px" } } }}>
      <DialogTitle sx={{ fontWeight: 700, fontSize: 19 }}>Suggest a change</DialogTitle>
      <DialogContent>
        <Stack spacing={2} sx={{ pt: 0.5 }}>
          <Typography sx={{ color: "text.secondary" }}>
            {owner} owns {target?.name} and will get your suggestion.
          </Typography>
          <Fld label="What should change?" htmlFor="sg1">
            <TextField id="sg1" select size="small" value={kind} onChange={(e) => { setKind(e.target.value); }}>
              {["A document is missing or out of date", "An answer was wrong", "A new suggested question", "Something else"].map((o) => (
                <MenuItem key={o} value={o}>{o}</MenuItem>
              ))}
            </TextField>
          </Fld>
          <Fld label="Details" htmlFor="sg2">
            <TextField
              id="sg2"
              multiline
              minRows={4}
              size="small"
              placeholder="e.g. The 2026 schedule of charges is out - load enhancement fee is now Rs 600/kW"
              value={details}
              onChange={(e) => { setDetails(e.target.value); }}
            />
          </Fld>
          <FormControlLabel
            control={<Checkbox size="small" checked={attach} onChange={(e) => { setAttach(e.target.checked); }} />}
            label="Attach the document I have"
            slotProps={{ typography: { fontSize: 13 } }}
          />
        </Stack>
      </DialogContent>
      <DialogActions sx={{ p: "14px 22px 20px" }}>
        <Button variant="outlined" onClick={onClose}>Cancel</Button>
        <Button variant="contained" onClick={() => void send()}>Send</Button>
      </DialogActions>
    </Dialog>
  );
};


export default SuggestDialog;
