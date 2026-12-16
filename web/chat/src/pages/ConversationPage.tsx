import { Box, CircularProgress, Stack } from "@mui/material";
import { useParams } from "react-router";
import { useEffect, useMemo } from "react";
import useSWR from "swr";
import ArtifactPanel from "components/sections/chat/ArtifactPanel";
import Composer from "components/sections/chat/Composer";
import FeedbackModal from "components/sections/chat/FeedbackModal";
import MessageList from "components/sections/chat/MessageList";
import SourceDrawer from "components/sections/chat/SourceDrawer";
import { useChat } from "providers/ChatProvider";
import type { Chat } from "services/api/types";
import type { Message as BlockMessage } from "components/blocks/types";

const ConversationPage = (): JSX.Element => {
  const { id } = useParams<{ id: string }>();
  const { data } = useSWR<Chat>(id ? `/chats/${id}` : null);
  const chat = useChat();

  useEffect(() => {
    if (id) chat.loadChat(id, data);
  }, [id, data, chat]);

  const messagesForList = chat.messages as unknown as BlockMessage[];
  const citationsForList = useMemo<Record<number, string>>(() => {
    const out: Record<number, string> = {};
    Object.values(chat.sources).forEach((s, i) => {
      out[i + 1] = s.title;
    });
    return out;
  }, [chat.sources]);

  if (!id) return <Box sx={{ p: 4 }}>No chat.</Box>;

  return (
    <Box sx={{ display: "flex", height: "100%", overflow: "hidden" }}>
      <Stack sx={{ flex: 1, minWidth: 0, height: "100%" }}>
        {data ? (
          <MessageList messages={messagesForList} citationsById={citationsForList} />
        ) : (
          <Stack alignItems="center" justifyContent="center" sx={{ flex: 1 }}>
            <CircularProgress size={24} />
          </Stack>
        )}
        <Box sx={{ px: 3, pb: 2.25, pt: 1.25 }}>
          <Box sx={{ maxWidth: 820, mx: "auto" }}>
            <Composer />
          </Box>
        </Box>
      </Stack>

      {chat.openArtifactId ? <ArtifactPanel artifactId={chat.openArtifactId} /> : null}
      <SourceDrawer openId={chat.openSourceId} onClose={chat.closeSource} />
      <FeedbackModal />
    </Box>
  );
};

export default ConversationPage;
