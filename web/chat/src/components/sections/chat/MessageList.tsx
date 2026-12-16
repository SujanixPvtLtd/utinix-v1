import { Box, Stack } from "@mui/material";
import { useEffect, useMemo, useRef } from "react";
import type { Message } from "components/blocks/types";
import MessageItem from "./MessageItem";

interface Props {
  messages: Message[];
  citationsById: Record<number, string>;
}

const MessageList = ({ messages, citationsById }: Props): JSX.Element => {
  const scrollerRef = useRef<HTMLDivElement | null>(null);
  const lastKey = useMemo(() => {
    const last = messages[messages.length - 1];
    if (!last) return "";
    return `${last.id}-${String(last.blocks?.length ?? 0)}-${String((last.streamingText ?? "").length)}`;
  }, [messages]);

  useEffect(() => {
    const el = scrollerRef.current;
    if (!el) return;
    el.scrollTo({ top: el.scrollHeight, behavior: "smooth" });
  }, [lastKey]);

  return (
    <Box ref={scrollerRef} sx={{ flex: 1, overflowY: "auto", px: 3, py: 3.5 }}>
      <Stack spacing={3.25} sx={{ maxWidth: 820, mx: "auto" }}>
        {messages.map((m) => (
          <MessageItem key={m.id} message={m} citationsById={citationsById} />
        ))}
      </Stack>
    </Box>
  );
};

export default MessageList;
