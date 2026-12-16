import { useState } from "react";
import Autocomplete from "@mui/material/Autocomplete";
import Avatar from "@mui/material/Avatar";
import Button from "@mui/material/Button";
import Chip from "@mui/material/Chip";
import IconButton from "@mui/material/IconButton";
import Paper from "@mui/material/Paper";
import Stack from "@mui/material/Stack";
import TextField from "@mui/material/TextField";
import Typography from "@mui/material/Typography";
import { Icon } from "@iconify/react";

export interface AccessUser {
  id: string;
  name: string;
  email?: string;
}

export interface AssistantAccessProps {
  owner: AccessUser;
  editors: AccessUser[];
  candidates: AccessUser[];
  groups: string[];
  onAddEditor: (userId: string) => Promise<void> | void;
  onRemoveEditor: (userId: string) => Promise<void> | void;
  onEditGroups: () => void;
}

const AssistantAccess = ({
  owner,
  editors,
  candidates,
  groups,
  onAddEditor,
  onRemoveEditor,
  onEditGroups,
}: AssistantAccessProps): JSX.Element => {
  const [selected, setSelected] = useState<AccessUser | null>(null);

  return (
    <Stack spacing={3}>
      <Paper elevation={0} sx={{ p: 2.5, borderRadius: 3, bgcolor: "var(--color-bg2)" }}>
        <Typography variant="subtitle2" sx={{ fontWeight: 700, mb: 1 }}>Owner</Typography>
        <Stack direction="row" spacing={1.5} sx={{ alignItems: "center" }}>
          <Avatar sx={{ width: 32, height: 32, fontSize: 12 }}>{owner.name.slice(0, 2)}</Avatar>
          <Stack>
            <Typography variant="body2" sx={{ fontWeight: 500 }}>{owner.name}</Typography>
            {owner.email !== undefined && (
              <Typography variant="caption" sx={{ color: "text.secondary" }}>{owner.email}</Typography>
            )}
          </Stack>
        </Stack>
      </Paper>

      <Paper elevation={0} sx={{ p: 2.5, borderRadius: 3, bgcolor: "var(--color-bg2)" }}>
        <Typography variant="subtitle2" sx={{ fontWeight: 700, mb: 1 }}>Editors</Typography>
        <Stack spacing={1.5}>
          <Stack direction="row" spacing={1}>
            <Autocomplete
              options={candidates}
              value={selected}
              onChange={(_, v) => { setSelected(v); }}
              getOptionLabel={(o) => o.name}
              sx={{ flex: 1 }}
              renderInput={(params) => <TextField {...params} placeholder="Add editor…" />}
            />
            <Button
              variant="contained"
              disabled={selected === null}
              onClick={() => {
                if (selected !== null) {
                  void onAddEditor(selected.id);
                  setSelected(null);
                }
              }}
            >
              Add
            </Button>
          </Stack>
          <Stack>
            {editors.map((e) => (
              <Stack key={e.id} direction="row" sx={{ alignItems: "center", py: 1 }} spacing={1.5}>
                <Avatar sx={{ width: 28, height: 28, fontSize: 11 }}>{e.name.slice(0, 2)}</Avatar>
                <Typography variant="body2" sx={{ flex: 1 }}>{e.name}</Typography>
                <IconButton size="small" onClick={() => void onRemoveEditor(e.id)} aria-label="Remove">
                  <Icon icon="material-symbols:close-rounded" width={18} />
                </IconButton>
              </Stack>
            ))}
          </Stack>
        </Stack>
      </Paper>

      <Paper elevation={0} sx={{ p: 2.5, borderRadius: 3, bgcolor: "var(--color-bg2)" }}>
        <Stack direction="row" sx={{ alignItems: "center", justifyContent: "space-between", mb: 1.5 }}>
          <Typography variant="subtitle2" sx={{ fontWeight: 700 }}>Groups allowed to use</Typography>
          <Button size="small" onClick={onEditGroups}>Edit</Button>
        </Stack>
        <Stack direction="row" spacing={1} sx={{ flexWrap: "wrap", gap: 1 }}>
          {groups.map((g) => <Chip key={g} label={g} />)}
        </Stack>
      </Paper>
    </Stack>
  );
};

export default AssistantAccess;
