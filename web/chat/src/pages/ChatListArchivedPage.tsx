import { Icon } from "@iconify/react";
import { Alert, Box, IconButton, Stack, Typography } from "@mui/material";
import useSWR, { mutate } from "swr";
import { Link, useNavigate } from "react-router";
import EmptyState from "components/common/EmptyState";
import { paths } from "routes/paths";
import * as chatsApi from "services/api/chats";
import type { ChatPage } from "services/api/types";

const ChatListArchivedPage = (): JSX.Element => {
  const key = "/chats?tab=archived";
  const { data } = useSWR<ChatPage>(key);
  const items = data?.items ?? [];
  const navigate = useNavigate();

  return (
    <Box sx={{ maxWidth: 960, mx: "auto", px: 3, py: 4, display: "flex", flexDirection: "column", gap: 2 }}>
      <Stack direction="row" alignItems="center" spacing={1}>
        <Link to={paths.chats} style={{ color: "var(--color-text2)", fontSize: 14 }}>
          Chats
        </Link>
        <Typography variant="caption" color="text.secondary">
          /
        </Typography>
        <Typography variant="body2" sx={{ fontWeight: 600 }}>
          Archived
        </Typography>
      </Stack>
      <Typography variant="h5" sx={{ fontWeight: 700 }}>
        Archived chats
      </Typography>
      <Alert severity="info" variant="outlined">
        Chats auto-archive after 90 idle days. Restore brings one back to your active list.
      </Alert>

      {items.length === 0 ? (
        <EmptyState title="Nothing archived yet" subtitle="Archived chats will land here." />
      ) : (
        <Stack sx={{ border: "1px solid var(--color-line)", borderRadius: 2, overflow: "hidden" }}>
          {items.map((c) => (
            <Stack
              key={c.id}
              direction="row"
              alignItems="center"
              spacing={1.5}
              sx={{
                px: 2,
                py: 1.25,
                borderBottom: "1px solid var(--color-line)",
                "&:last-of-type": { borderBottom: 0 },
                cursor: "pointer",
                "&:hover": { background: "var(--color-bg2)" },
              }}
              onClick={() => navigate(paths.chat(c.id))}
            >
              <Stack sx={{ flex: 1, minWidth: 0 }}>
                <Typography variant="body2" sx={{ fontWeight: 600 }} noWrap>
                  {c.title}
                </Typography>
                <Typography variant="caption" color="text.secondary" noWrap>
                  Archived {c.archived ? new Date(c.archived.at).toLocaleDateString() : ""}
                  {c.archived?.auto ? " · auto" : ""}
                </Typography>
              </Stack>
              <IconButton
                size="small"
                onClick={(e) => {
                  e.stopPropagation();
                  void chatsApi.restore(c.id).then(() => mutate(key));
                }}
                aria-label="Restore chat"
              >
                <Icon icon="material-symbols:restore-rounded" width={18} />
              </IconButton>
            </Stack>
          ))}
        </Stack>
      )}
    </Box>
  );
};

export default ChatListArchivedPage;
