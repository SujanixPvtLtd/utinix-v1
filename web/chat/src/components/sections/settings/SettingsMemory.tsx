import { useState } from "react";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import IconButton from "@mui/material/IconButton";
import Stack from "@mui/material/Stack";
import TextField from "@mui/material/TextField";
import Typography from "@mui/material/Typography";
import { Icon } from "@iconify/react";
import Dialog from "components/common/Dialog";
import ConfirmDialog from "components/sections/home/ConfirmDialog";
import { ListBox, ListRow, Section, SetRow, Toggle, fieldLabelSx, inputSx } from "components/sections/settings/settingsUi";

export interface MemoryItem { id: string; text: string; addedAt: string }

const SettingsMemory = ({
  items,
  memoryOn,
  pastChats,
  onToggle,
  onAdd,
  onEdit,
  onDelete,
  onClearAll,
}: {
  items: MemoryItem[];
  memoryOn: boolean;
  pastChats: boolean;
  onToggle: (key: "memoryOn" | "pastChats", on: boolean) => void;
  onAdd: (text: string) => Promise<void> | void;
  onEdit: (id: string, text: string) => Promise<void> | void;
  onDelete: (id: string) => Promise<void> | void;
  onClearAll: () => Promise<void> | void;
}): JSX.Element => {
  // `null` closed, "" adding a new memory, an id editing that memory.
  const [editing, setEditing] = useState<string | null>(null);
  const [text, setText] = useState("");
  const [confirmClear, setConfirmClear] = useState(false);
  const open = (id: string, initial: string): void => { setEditing(id); setText(initial); };
  const save = async (): Promise<void> => {
    if (text.trim() === "") return;
    if (editing === "") await onAdd(text.trim());
    else if (editing !== null) await onEdit(editing, text.trim());
    setEditing(null);
  };
  return (
    <Section title="Memory" sub="Utinix AI remembers useful context from your chats in this workspace. Only you can see it.">
      <SetRow title="Generate memory from chats" sub="Learn your role, preferences and ongoing work">
        <Toggle checked={memoryOn} label="Generate memory" onChange={(on) => { onToggle("memoryOn", on); }} />
      </SetRow>
      <SetRow title="Search and reference past chats" sub="Pick up where you left off when you mention earlier work">
        <Toggle checked={pastChats} label="Past chats" onChange={(on) => { onToggle("pastChats", on); }} />
      </SetRow>
      <Stack direction="row" sx={{ alignItems: "center", mt: "16px" }}>
        <Typography component="b" sx={{ flex: 1, fontWeight: 700 }}>What Utinix AI remembers</Typography>
        <Button size="small" variant="outlined" color="inherit" sx={{ borderColor: "var(--color-line)", fontWeight: 500 }} startIcon={<Icon icon="material-symbols:add-rounded" width={16} />} onClick={() => { open("", ""); }}>
          Add
        </Button>
      </Stack>
      <ListBox>
        {items.map((m) => (
          <ListRow key={m.id}>
            <Box sx={{ color: "var(--color-text3)", display: "flex" }}><Icon icon="material-symbols:bookmark-outline-rounded" width={16} /></Box>
            <Typography sx={{ flex: 1, fontSize: 13 }}>{m.text}</Typography>
            <IconButton size="small" aria-label="Edit" onClick={() => { open(m.id, m.text); }}>
              <Icon icon="material-symbols:edit-outline-rounded" width={16} />
            </IconButton>
            <IconButton size="small" aria-label="Forget" onClick={() => void onDelete(m.id)}>
              <Icon icon="material-symbols:delete-outline-rounded" width={16} />
            </IconButton>
          </ListRow>
        ))}
        {items.length === 0 && <Typography sx={{ p: "18px", fontSize: 13, textAlign: "center", color: "text.secondary" }}>Nothing remembered yet.</Typography>}
      </ListBox>
      <Stack direction="row" sx={{ justifyContent: "flex-end", mt: "10px" }}>
        <Button size="small" variant="outlined" color="error" onClick={() => { setConfirmClear(true); }}>Forget everything</Button>
      </Stack>
      <Dialog
        open={editing !== null}
        onClose={() => { setEditing(null); }}
        title={editing === "" ? "Add to memory" : "Edit memory"}
        actions={
          <>
            <Button color="inherit" onClick={() => { setEditing(null); }}>Cancel</Button>
            <Button variant="contained" onClick={() => void save()}>Save</Button>
          </>
        }
      >
        <Typography component="label" htmlFor="mem-text" sx={fieldLabelSx}>{editing === "" ? "What should Utinix AI remember?" : "Memory"}</Typography>
        <TextField id="mem-text" fullWidth multiline minRows={3} placeholder="e.g. Always show amounts in ₹ lakh" value={text} onChange={(e) => { setText(e.target.value); }} sx={inputSx} />
      </Dialog>
      <ConfirmDialog
        open={confirmClear}
        title="Forget everything?"
        text="Utinix AI will forget all saved memory for this workspace. Your chats are not deleted."
        confirmLabel="Forget everything"
        onClose={() => { setConfirmClear(false); }}
        onConfirm={() => void onClearAll()}
      />
    </Section>
  );
};

export default SettingsMemory;
