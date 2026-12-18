import { Icon } from "@iconify/react";
import { Menu, MenuItem, Stack, Typography } from "@mui/material";
import { useState } from "react";
import useSWR from "swr";
import { useChat } from "providers/ChatProvider";
import StrokeIcon from "components/common/StrokeIcon";
import Cb from "./Cb";
import type { AssistantPage } from "services/api/types";

const AssistantPicker = (): JSX.Element => {
  const { assistantId, setAssistant } = useChat();
  const [anchor, setAnchor] = useState<HTMLElement | null>(null);
  const { data } = useSWR<AssistantPage>("/assistants?scope=all");
  const items = data?.items ?? [];
  const current = items.find((a) => a.id === assistantId);
  return (
    <>
      <Cb
        on={current !== undefined}
        aria-haspopup="menu"
        onClick={(e) => { setAnchor(e.currentTarget); }}
      >
        {current?.icon !== undefined ? <Icon icon={current.icon} width={16} /> : <StrokeIcon name="grid" />}
        <span style={{ maxWidth: 170, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{current?.name ?? "Assistant"}</span>
        {current ? (
          <span
            role="button"
            tabIndex={0}
            aria-label="Remove assistant"
            onClick={(e) => { e.stopPropagation(); setAssistant(null); }}
            onKeyDown={(e) => { if (e.key === "Enter") { e.stopPropagation(); setAssistant(null); } }}
            style={{ display: "inline-flex", width: 22, height: 22, alignItems: "center", justifyContent: "center", borderRadius: 6 }}
          >
            <StrokeIcon name="x" size="xs" />
          </span>
        ) : null}
      </Cb>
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
