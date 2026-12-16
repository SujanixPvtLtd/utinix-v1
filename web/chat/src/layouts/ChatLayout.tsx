import { Outlet } from "react-router";
import Box from "@mui/material/Box";
import ChatProvider from "providers/ChatProvider";

// Wraps the single-conversation route (/chat/:id) so composer, messages, and
// the optional artifact side panel share the same ChatProvider instance.
const ChatLayout = (): React.ReactElement => (
  <ChatProvider>
    <Box
      sx={{
        display: "flex",
        height: "calc(100vh - 72px)",
        minHeight: 0,
        overflow: "hidden",
      }}
    >
      <Outlet />
    </Box>
  </ChatProvider>
);

export default ChatLayout;
