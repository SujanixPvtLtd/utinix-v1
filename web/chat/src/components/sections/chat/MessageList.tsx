import { Alert, Box, Button, Stack } from "@mui/material";
import { useEffect, useMemo, useRef } from "react";
import type { Message } from "components/blocks/types";
import MessageItem from "./MessageItem";

interface Props {
  messages: Message[];
  citationsById: Record<number, string>;
  error?: { code: string; retryAfterS?: number } | null;
  onRetry?: () => void;
  onDismissError?: () => void;
}

const MessageList = ({ messages, citationsById, error, onRetry, onDismissError }: Props): JSX.Element => {
  const scrollerRef = useRef<HTMLDivElement | null>(null);
  const lastKey = useMemo(() => {
    const last = messages[messages.length - 1];
    if (!last) return "";
    return `${last.id}-${String(messages.length)}-${String(last.blocks?.length ?? 0)}-${String((last.text ?? "").length)}`;
  }, [messages]);

  useEffect(() => {
    const el = scrollerRef.current;
    if (!el) return;
    el.scrollTo({ top: el.scrollHeight });
  }, [lastKey]);

  return (
    <Box ref={scrollerRef} sx={{ flex: 1, overflowY: "auto", px: 3, py: 3.5 }}>
      <Stack spacing={3.25} sx={{ maxWidth: 820, mx: "auto" }}>
        {messages.map((m, i) => (
          <MessageItem key={m.id} message={m} citationsById={citationsById} isLast={i === messages.length - 1} />
        ))}
        {error ? (
          <Alert
            severity="error"
            onClose={onDismissError}
            action={
              onRetry ? (
                <Button color="inherit" size="small" onClick={onRetry}>
                  Retry
                </Button>
              ) : undefined
            }
          >
            The reply could not be completed ({error.code}
            {error.retryAfterS !== undefined ? `, retry in ${String(error.retryAfterS)}s` : ""}).
          </Alert>
        ) : null}
      </Stack>
    </Box>
  );
};

export default MessageList;
