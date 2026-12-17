import { Icon } from "@iconify/react";
import { Button, Menu, MenuItem, Stack, Typography } from "@mui/material";
import { useState } from "react";
import useSWR from "swr";
import { useChat } from "providers/ChatProvider";
import type { AssistantPage } from "services/api/types";

const AssistantPicker = (): JSX.Element => {
  const { assistantId, setAssistant } = useChat();
  const [anchor, setAnchor] = useState<HTMLElement | null>(null);
  const { data } = useSWR<AssistantPage>("/assistants?scope=all");
  const items = data?.items ?? [];
  const current = items.find((a) => a.id === assistantId);
  return (
    <>
      <Button
        size="small"
        onClick={(e) => { setAnchor(e.currentTarget); }}
        startIcon={<Icon icon="material-symbols:smart-toy-outline-rounded" width={16} />}
        endIcon={<Icon icon="material-symbols:expand-more-rounded" width={14} />}
        sx={{
          textTransform: "none",
          color: current ? "var(--color-primary-t)" : "var(--color-text2)",
          background: current ? "var(--color-primary-l)" : "var(--color-bg)",
          border: "1px solid var(--color-line)",
          borderRadius: 2,
          px: 1.25,
          height: 36,
        }}
      >
        {current?.name ?? "No assistant"}
      </Button>
      <Menu
        anchorEl={anchor}
        open={Boolean(anchor)}
        onClose={() => { setAnchor(null); }}
        anchorOrigin={{ vertical: "top", horizontal: "left" }}
        transformOrigin={{ vertical: "bottom", horizontal: "left" }}
        slotProps={{ paper: { sx: { minWidth: 280, borderRadius: 2 } } }}
      >
        <MenuItem
          onClick={() => {
            setAssistant(null);
            setAnchor(null);
          }}
          selected={assistantId == null}
        >
          <Typography variant="body2">No assistant</Typography>
        </MenuItem>
        {items.map((a) => (
          <MenuItem
            key={a.id}
            selected={a.id === assistantId}
            onClick={() => {
              setAssistant(a.id);
              setAnchor(null);
            }}
          >
            <Stack>
              <Typography variant="body2" sx={{ fontWeight: 500 }}>
                {a.name}
              </Typography>
              <Typography variant="caption" color="text.secondary">
                {a.dept}
              </Typography>
            </Stack>
          </MenuItem>
        ))}
      </Menu>
    </>
  );
};

export default AssistantPicker;
