import { Icon } from "@iconify/react";
import { Box, InputBase, List, ListItemButton, ListItemText, Paper, Popover, Stack, Typography } from "@mui/material";
import useSWR from "swr";
import { useState, type KeyboardEvent } from "react";
import type { SavedPrompt } from "services/api/types";

interface Props {
  anchor: HTMLElement | null;
  open: boolean;
  onClose: () => void;
  onInsert: (text: string) => void;
}

const PromptsPalette = ({ anchor, open, onClose, onInsert }: Props): JSX.Element => {
  const { data } = useSWR<SavedPrompt[]>(open ? "/me/prompts" : null);
  const [q, setQ] = useState("");
  const list = (data ?? []).filter(
    (p) => p.name.toLowerCase().includes(q.toLowerCase()) || p.body.toLowerCase().includes(q.toLowerCase()),
  );
  const handleKey = (e: KeyboardEvent<HTMLInputElement>): void => {
    if (e.key === "Escape") onClose();
  };
  return (
    <Popover
      anchorEl={anchor}
      open={open}
      onClose={onClose}
      anchorOrigin={{ vertical: "top", horizontal: "left" }}
      transformOrigin={{ vertical: "bottom", horizontal: "left" }}
      slotProps={{ paper: { sx: { width: 420, borderRadius: 2, boxShadow: "var(--shadow-4)" } } }}
    >
      <Paper square elevation={0}>
        <Stack direction="row" spacing={1} sx={{ alignItems: "center", px: 1.5, py: 1, borderBottom: "1px solid var(--color-line)" }}>
          <Icon icon="material-symbols:text-snippet-outline-rounded" width={18} />
          <InputBase
            autoFocus
            placeholder="Find a saved prompt"
            value={q}
            onChange={(e) => { setQ(e.target.value); }}
            onKeyDown={handleKey}
            fullWidth
          />
        </Stack>
        <Box sx={{ maxHeight: "48vh", overflowY: "auto" }}>
          {list.length === 0 ? (
            <Typography variant="body2" color="text.secondary" sx={{ p: 3, textAlign: "center" }}>
              No saved prompts match.
            </Typography>
          ) : (
            <List disablePadding>
              {list.map((p) => (
                <ListItemButton
                  key={p.id}
                  onClick={() => {
                    onInsert(p.body);
                    onClose();
                  }}
                >
                  <ListItemText
                    primary={p.name}
                    secondary={p.body.slice(0, 120)}
                    slotProps={{
                      primary: { fontWeight: 600, fontSize: 14 },
                      secondary: { fontSize: 12.5 },
                    }}
                  />
                </ListItemButton>
              ))}
            </List>
          )}
        </Box>
      </Paper>
    </Popover>
  );
};

export default PromptsPalette;
