import { Button, InputAdornment, List, ListItemButton, ListItemText, TextField } from "@mui/material";
import { Icon } from "@iconify/react";
import { useState } from "react";
import useSWR from "swr";
import Dialog from "components/common/Dialog";
import type { ProjectPage } from "services/api/types";

interface Props {
  open: boolean;
  onClose: () => void;
  onPick: (projectId: string | null) => void;
}

const MoveToProjectDialog = ({ open, onClose, onPick }: Props): JSX.Element => {
  const { data } = useSWR<ProjectPage>(open ? "/projects?tab=mine" : null);
  const [q, setQ] = useState("");
  const items = (data?.items ?? []).filter((p) => p.name.toLowerCase().includes(q.toLowerCase()));
  return (
    <Dialog
      open={open}
      onClose={onClose}
      title="Move to project"
      actions={
        <Button
          onClick={() => {
            onPick(null);
            onClose();
          }}
        >
          Remove from project
        </Button>
      }
    >
      <TextField
        variant="outlined"
        autoFocus
        fullWidth
        size="small"
        value={q}
        onChange={(e) => { setQ(e.target.value); }}
        placeholder="Find a project"
        slotProps={{
          input: {
            startAdornment: (
              <InputAdornment position="start">
                <Icon icon="material-symbols:search-rounded" width={18} />
              </InputAdornment>
            ),
          },
        }}
        sx={{ mb: 1 }}
      />
      <List dense sx={{ maxHeight: 360, overflowY: "auto" }}>
        {items.map((p) => (
          <ListItemButton
            key={p.id}
            onClick={() => {
              onPick(p.id);
              onClose();
            }}
          >
            <ListItemText
              primary={p.name}
              secondary={p.desc}
              slotProps={{ primary: { fontWeight: 500, fontSize: 14 } }}
            />
          </ListItemButton>
        ))}
      </List>
    </Dialog>
  );
};

export default MoveToProjectDialog;
