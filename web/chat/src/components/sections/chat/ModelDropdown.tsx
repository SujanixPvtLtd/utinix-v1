import { Icon } from "@iconify/react";
import { Button, Menu, MenuItem, Stack, Typography } from "@mui/material";
import { useState } from "react";
import { models as seededModels } from "data/models";
import { useChat } from "providers/ChatProvider";

const ModelDropdown = (): JSX.Element => {
  const { modelId, setModel } = useChat();
  const [anchor, setAnchor] = useState<HTMLElement | null>(null);
  const current = seededModels.find((m) => m.id === modelId) ?? seededModels[0];
  return (
    <>
      <Button
        size="small"
        onClick={(e) => { setAnchor(e.currentTarget); }}
        endIcon={<Icon icon="material-symbols:expand-more-rounded" width={16} />}
        sx={{
          textTransform: "none",
          color: "var(--color-text)",
          border: "1px solid var(--color-line)",
          borderRadius: 2,
          px: 1.25,
          height: 36,
        }}
      >
        {current?.name ?? "Model"}
      </Button>
      <Menu
        anchorEl={anchor}
        open={Boolean(anchor)}
        onClose={() => { setAnchor(null); }}
        anchorOrigin={{ vertical: "top", horizontal: "left" }}
        transformOrigin={{ vertical: "bottom", horizontal: "left" }}
        slotProps={{ paper: { sx: { minWidth: 280, borderRadius: 2 } } }}
      >
        {seededModels.map((m) => (
          <MenuItem
            key={m.id}
            selected={m.id === modelId}
            onClick={() => {
              setModel(m.id);
              setAnchor(null);
            }}
          >
            <Stack sx={{ flex: 1 }}>
              <Typography variant="body2" sx={{ fontWeight: 500 }}>
                {m.name}
              </Typography>
              <Typography variant="caption" color="text.secondary">
                {m.desc} · {(m.contextLen / 1000).toFixed(0)}k ctx
              </Typography>
            </Stack>
          </MenuItem>
        ))}
      </Menu>
    </>
  );
};

export default ModelDropdown;
