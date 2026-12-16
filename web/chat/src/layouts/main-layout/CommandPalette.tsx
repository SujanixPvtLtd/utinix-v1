import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router";
import Dialog from "@mui/material/Dialog";
import InputAdornment from "@mui/material/InputAdornment";
import List from "@mui/material/List";
import ListItemButton from "@mui/material/ListItemButton";
import ListItemText from "@mui/material/ListItemText";
import TextField from "@mui/material/TextField";
import { Icon } from "@iconify/react";
import { sitemap } from "routes/sitemap";

const CommandPalette = ({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}): JSX.Element => {
  const [q, setQ] = useState("");
  const nav = useNavigate();

  useEffect(() => {
    if (!open) setQ("");
  }, [open]);

  const items = useMemo(() => {
    const all = sitemap.flatMap((g) => g.items.map((i) => ({ ...i, groupLabel: g.label })));
    if (q.trim() === "") return all;
    const needle = q.toLowerCase();
    return all.filter((i) => i.label.toLowerCase().includes(needle));
  }, [q]);

  return (
    <Dialog open={open} onClose={onClose} fullWidth maxWidth="sm">
      <TextField
        variant="outlined"
        autoFocus
        placeholder="Search chats, projects, people…"
        value={q}
        onChange={(e) => setQ(e.target.value)}
        slotProps={{
          input: {
            startAdornment: (
              <InputAdornment position="start">
                <Icon icon="material-symbols:search-rounded" width={18} />
              </InputAdornment>
            ),
          },
        }}
        sx={{ p: 2 }}
      />
      <List dense disablePadding>
        {items.map((item) => (
          <ListItemButton
            key={item.key}
            onClick={() => {
              nav(item.path);
              onClose();
            }}
          >
            <Icon icon={item.icon} width={18} style={{ marginRight: 12 }} />
            <ListItemText primary={item.label} secondary={item.groupLabel} />
          </ListItemButton>
        ))}
      </List>
    </Dialog>
  );
};

export default CommandPalette;
