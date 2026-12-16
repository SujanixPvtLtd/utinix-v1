import { Icon } from "@iconify/react";
import { Box, IconButton, Stack, Tooltip, Typography } from "@mui/material";
import { useState } from "react";
import BlockRenderer from "components/blocks/BlockRenderer";
import type { Message } from "components/blocks/types";
import { useChat } from "providers/ChatProvider";
import { useAuth } from "providers/AuthProvider";
import AvatarBubble from "components/common/AvatarBubble";
import FollowupsRow from "./FollowupsRow";
import MessageSteps from "./MessageSteps";
import ResearchCard from "./ResearchCard";

interface Props {
  message: Message;
  citationsById: Record<number, string>;
}

const MessageItem = ({ message, citationsById }: Props): JSX.Element => {
  const { user } = useAuth();
  const { retryMessage, openFeedbackModal, editMessage } = useChat();
  const [editing, setEditing] = useState<string | null>(null);

  if (message.role === "user") {
    return (
      <Stack alignItems="flex-end" spacing={1} sx={{ alignSelf: "flex-end", maxWidth: "82%" }}>
        <Box
          sx={{
            background: "var(--color-bg2)",
            borderRadius: "16px 16px 4px 16px",
            px: 2,
            py: 1.25,
            whiteSpace: "pre-wrap",
            wordWrap: "break-word",
          }}
        >
          {editing != null ? (
            <textarea
              autoFocus
              value={editing}
              onChange={(e) => setEditing(e.target.value)}
              onBlur={() => {
                if (editing != null && editing !== message.text) void editMessage(message.id, editing);
                setEditing(null);
              }}
              style={{
                border: 0,
                background: "transparent",
                outline: "none",
                resize: "none",
                width: "100%",
                minHeight: 48,
                font: "inherit",
                color: "inherit",
              }}
            />
          ) : (
            message.text
          )}
        </Box>
        <Stack direction="row" spacing={0.25}>
          <Tooltip title="Edit">
            <IconButton size="small" onClick={() => setEditing(message.text ?? "")} aria-label="Edit">
              <Icon icon="material-symbols:edit-outline-rounded" width={16} />
            </IconButton>
          </Tooltip>
          <Tooltip title="Copy">
            <IconButton size="small" onClick={() => void navigator.clipboard.writeText(message.text ?? "")} aria-label="Copy">
              <Icon icon="material-symbols:content-copy-outline-rounded" width={16} />
            </IconButton>
          </Tooltip>
        </Stack>
      </Stack>
    );
  }

  const ctx = { messageId: message.id, citationsById };
  return (
    <Stack direction="row" spacing={2} alignItems="flex-start">
      <AvatarBubble
        name="Utinix"
        size={30}
        bg="var(--color-primary)"
        fg="var(--color-on-primary)"
      />
      <Stack sx={{ flex: 1, minWidth: 0 }} spacing={1.5}>
        {message.research ? <ResearchCard message={message} /> : null}
        <MessageSteps message={message} />
        {message.streamingText ? (
          <Typography component="p" sx={{ m: 0, lineHeight: 1.65, color: "var(--color-text)" }}>
            {message.streamingText}
            {message.pending ? (
              <span style={{ color: "var(--color-primary)", animation: "pulse 1s infinite" }}>▍</span>
            ) : null}
          </Typography>
        ) : null}
        {(message.blocks ?? []).map((b, i) => (
          <BlockRenderer key={i} block={b} ctx={ctx} index={i} />
        ))}
        {!message.pending && (message.followups ?? []).length > 0 ? (
          <FollowupsRow items={message.followups ?? []} />
        ) : null}
        {!message.pending ? (
          <Stack direction="row" spacing={0.25} sx={{ color: "var(--color-text2)" }}>
            <Tooltip title="Copy">
              <IconButton size="small" onClick={() => void navigator.clipboard.writeText(message.text ?? "")} aria-label="Copy">
                <Icon icon="material-symbols:content-copy-outline-rounded" width={16} />
              </IconButton>
            </Tooltip>
            <Tooltip title="Retry">
              <IconButton size="small" onClick={() => void retryMessage(message.id)} aria-label="Retry">
                <Icon icon="material-symbols:refresh-rounded" width={16} />
              </IconButton>
            </Tooltip>
            <Tooltip title="Good response">
              <IconButton
                size="small"
                onClick={() => openFeedbackModal(message.id, "up")}
                sx={{ color: message.feedback === "up" ? "var(--color-primary)" : "inherit" }}
                aria-label="Good response"
              >
                <Icon icon="material-symbols:thumb-up-outline-rounded" width={16} />
              </IconButton>
            </Tooltip>
            <Tooltip title="Bad response">
              <IconButton
                size="small"
                onClick={() => openFeedbackModal(message.id, "down")}
                sx={{ color: message.feedback === "down" ? "var(--color-primary)" : "inherit" }}
                aria-label="Bad response"
              >
                <Icon icon="material-symbols:thumb-down-outline-rounded" width={16} />
              </IconButton>
            </Tooltip>
            {user ? (
              <Typography variant="caption" color="text.secondary" sx={{ alignSelf: "center", ml: 1 }}>
                {message.outcome === "refused" ? "Refused" : ""}
              </Typography>
            ) : null}
          </Stack>
        ) : null}
      </Stack>
    </Stack>
  );
};

export default MessageItem;
