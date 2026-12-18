import { useState } from "react";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import IconButton from "@mui/material/IconButton";
import Stack from "@mui/material/Stack";
import TextField from "@mui/material/TextField";
import Typography from "@mui/material/Typography";
import { Icon } from "@iconify/react";
import Dialog from "components/common/Dialog";
import { ListBox, ListRow, Section, fieldLabelSx, inputSx } from "components/sections/settings/settingsUi";

export interface SavedPrompt { id: string; name: string; body: string }

const SettingsPrompts = ({
  prompts,
  onAdd,
  onDelete,
}: {
  prompts: SavedPrompt[];
  onAdd: (name: string, body: string) => Promise<void> | void;
  onDelete: (id: string) => Promise<void> | void;
}): JSX.Element => {
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [body, setBody] = useState("");
  const close = (): void => { setOpen(false); setName(""); setBody(""); };
  const save = async (): Promise<void> => {
    if (name.trim() === "" || body.trim() === "") return;
    await onAdd(name.trim(), body.trim());
    close();
  };
  return (
    <Section title="Saved prompts" sub="Type / in any message box to use one.">
      <ListBox>
        {prompts.map((p) => (
          <ListRow key={p.id}>
            <Box sx={{ flex: 1 }}>
              <Typography component="b" sx={{ fontSize: 13, fontWeight: 700 }}>{p.name}</Typography>
              <Typography component="span" sx={{ display: "block", fontSize: 12, color: "text.secondary" }}>{p.body}</Typography>
            </Box>
            <IconButton size="small" onClick={() => void onDelete(p.id)} aria-label={`Delete ${p.name}`}>
              <Icon icon="material-symbols:delete-outline-rounded" width={18} />
            </IconButton>
          </ListRow>
        ))}
        {prompts.length === 0 && <Typography sx={{ p: "18px", fontSize: 13, color: "text.secondary" }}>No saved prompts yet.</Typography>}
      </ListBox>
      <Stack direction="row" sx={{ justifyContent: "flex-end", mt: "10px" }}>
        <Button variant="contained" startIcon={<Icon icon="material-symbols:add-rounded" width={18} />} onClick={() => { setOpen(true); }}>
          New saved prompt
        </Button>
      </Stack>
      <Dialog
        open={open}
        onClose={close}
        title="New saved prompt"
        actions={
          <>
            <Button color="inherit" onClick={close}>Cancel</Button>
            <Button variant="contained" onClick={() => void save()}>Save</Button>
          </>
        }
      >
        <Stack spacing="12px">
          <Box>
            <Typography component="label" htmlFor="sp-name" sx={fieldLabelSx}>Name</Typography>
            <TextField id="sp-name" fullWidth placeholder="e.g. Board-note format" value={name} onChange={(e) => { setName(e.target.value); }} sx={inputSx} />
          </Box>
          <Box>
            <Typography component="label" htmlFor="sp-body" sx={fieldLabelSx}>Prompt</Typography>
            <TextField id="sp-body" fullWidth multiline minRows={4} value={body} onChange={(e) => { setBody(e.target.value); }} sx={inputSx} />
          </Box>
        </Stack>
      </Dialog>
    </Section>
  );
};

export default SettingsPrompts;
