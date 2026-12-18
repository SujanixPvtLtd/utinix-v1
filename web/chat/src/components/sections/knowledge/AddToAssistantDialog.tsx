import { useState } from "react";
import useSWR from "swr";
import { useSnackbar } from "notistack";
import Button from "@mui/material/Button";
import Dialog from "@mui/material/Dialog";
import DialogActions from "@mui/material/DialogActions";
import DialogContent from "@mui/material/DialogContent";
import DialogTitle from "@mui/material/DialogTitle";
import List from "@mui/material/List";
import ListItem from "@mui/material/ListItem";
import ListItemText from "@mui/material/ListItemText";
import Typography from "@mui/material/Typography";
import { linkCollection } from "services/api/assistants";
import type { AssistantCardData } from "components/sections/assistants/AssistantCard";
import type { KnowledgeItem } from "services/api/knowledge";

export interface AddToAssistantDialogProps {
  open: boolean;
  onClose: () => void;
  collection: KnowledgeItem;
}

// Gives this collection to an assistant the user owns, so the assistant answers from it.
const AddToAssistantDialog = ({ open, onClose, collection }: AddToAssistantDialogProps): JSX.Element => {
  const { enqueueSnackbar } = useSnackbar();
  const { data, isLoading } = useSWR<{ items: AssistantCardData[] }>(open ? "/assistants?scope=owned" : null);
  const [busy, setBusy] = useState<string | null>(null);
  const items = data?.items ?? [];

  const add = async (a: AssistantCardData): Promise<void> => {
    setBusy(a.id);
    try {
      await linkCollection(a.id, collection.id);
      enqueueSnackbar(`${a.name} now searches ${collection.name}`, { variant: "success" });
      onClose();
    } catch {
      enqueueSnackbar("Could not add it. Try again.", { variant: "error" });
    } finally {
      setBusy(null);
    }
  };

  return (
    <Dialog open={open} onClose={onClose} fullWidth maxWidth="sm">
      <DialogTitle sx={{ fontWeight: 700 }}>Add to my assistant</DialogTitle>
      <DialogContent>
        <Typography variant="body2" sx={{ color: "text.secondary" }}>
          Pick an assistant you own. It will answer from {collection.name}, and only for people who are allowed to read it.
        </Typography>
        {!isLoading && items.length === 0 && (
          <Typography sx={{ mt: 2 }}>You don&apos;t own an assistant yet. Create one from Assistants first.</Typography>
        )}
        <List>
          {items.map((a) => (
            <ListItem
              key={a.id}
              disableGutters
              secondaryAction={
                <Button size="small" variant="outlined" disabled={busy !== null} onClick={() => void add(a)}>
                  {busy === a.id ? "Adding..." : "Add"}
                </Button>
              }
            >
              <ListItemText primary={a.name} secondary={a.desc} />
            </ListItem>
          ))}
        </List>
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose}>Close</Button>
      </DialogActions>
    </Dialog>
  );
};

export default AddToAssistantDialog;
