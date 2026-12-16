import { Icon } from "@iconify/react";
import {
  Box,
  Checkbox,
  Chip,
  IconButton,
  InputAdornment,
  Stack,
  Tab,
  Tabs,
  TextField,
  Typography,
} from "@mui/material";
import { useMemo, useState } from "react";
import { Link, useNavigate } from "react-router";
import useSWR, { mutate } from "swr";
import BulkActionsBar from "components/sections/chat/BulkActionsBar";
import ChatRowMenu from "components/sections/chat/ChatRowMenu";
import MoveToProjectDialog from "components/sections/chat/MoveToProjectDialog";
import RenameChatDialog from "components/sections/chat/RenameChatDialog";
import ShareChatDialog from "components/sections/chat/ShareChatDialog";
import EmptyState from "components/common/EmptyState";
import { paths } from "routes/paths";
import * as chatsApi from "services/api/chats";
import type { ChatPage, ChatSummary } from "services/api/types";

type Filter = "all" | "starred" | "in-projects" | "no-project";
const FILTERS: Array<[Filter, string]> = [
  ["all", "All"],
  ["starred", "Starred"],
  ["in-projects", "In projects"],
  ["no-project", "No project"],
];
const WHEN_ORDER: ChatSummary["when"][] = ["today", "yesterday", "thisWeek", "older"];
const WHEN_LABEL: Record<ChatSummary["when"], string> = {
  today: "Today",
  yesterday: "Yesterday",
  thisWeek: "This week",
  older: "Older",
};

const ChatListPage = (): JSX.Element => {
  const [filter, setFilter] = useState<Filter>("all");
  const [q, setQ] = useState("");
  const [selected, setSelected] = useState<string[]>([]);
  const [renameFor, setRenameFor] = useState<ChatSummary | null>(null);
  const [moveFor, setMoveFor] = useState<ChatSummary | null>(null);
  const [shareFor, setShareFor] = useState<ChatSummary | null>(null);
  const navigate = useNavigate();

  const params = new URLSearchParams({ tab: "active" });
  if (filter === "starred") params.set("starred", "true");
  if (filter === "in-projects") params.set("project", "in");
  if (filter === "no-project") params.set("project", "out");
  if (q) params.set("q", q);
  const key = `/chats?${params.toString()}`;
  const { data } = useSWR<ChatPage>(key);
  const items = data?.items ?? [];

  const grouped = useMemo(() => {
    const groups: Record<ChatSummary["when"], ChatSummary[]> = {
      today: [],
      yesterday: [],
      thisWeek: [],
      older: [],
    };
    items.forEach((c) => groups[c.when].push(c));
    return groups;
  }, [items]);

  const toggleRow = (id: string): void => {
    setSelected((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };
  const clearSelected = (): void => setSelected([]);

  return (
    <Box sx={{ maxWidth: 960, mx: "auto", px: 3, py: 4, display: "flex", flexDirection: "column", gap: 2 }}>
      <Stack direction="row" alignItems="flex-end" spacing={2} flexWrap="wrap">
        <Stack sx={{ flex: 1 }}>
          <Typography variant="h5" sx={{ fontWeight: 700 }}>
            Chats
          </Typography>
          <Typography variant="body2" color="text.secondary">
            Everything you&rsquo;ve talked about with Utinix.
          </Typography>
        </Stack>
        <Link to={paths.chatsArchived} style={{ color: "var(--color-primary)", fontSize: 14 }}>
          Archived chats →
        </Link>
      </Stack>

      <Stack direction="row" spacing={1.5} flexWrap="wrap">
        <TextField
          variant="outlined"
          size="small"
          placeholder="Search chats"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          sx={{ flex: 1, minWidth: 220 }}
          slotProps={{
            input: {
              startAdornment: (
                <InputAdornment position="start">
                  <Icon icon="material-symbols:search-rounded" width={18} />
                </InputAdornment>
              ),
            },
          }}
        />
        <Tabs
          value={filter}
          onChange={(_, v: Filter) => setFilter(v)}
          sx={{ minHeight: 40, "& .MuiTab-root": { minHeight: 40, textTransform: "none" } }}
        >
          {FILTERS.map(([v, l]) => (
            <Tab key={v} label={l} value={v} />
          ))}
        </Tabs>
      </Stack>

      <BulkActionsBar
        count={selected.length}
        onMove={() => setMoveFor(items.find((c) => c.id === selected[0]) ?? null)}
        onDelete={() => {
          void chatsApi.bulkDelete(selected).then(() => {
            void mutate(key);
            clearSelected();
          });
        }}
        onClear={clearSelected}
      />

      {items.length === 0 ? (
        <EmptyState title="No chats found" subtitle="Change filters or start a new chat from the home page." />
      ) : (
        <Stack spacing={2}>
          {WHEN_ORDER.map((w) =>
            grouped[w].length === 0 ? null : (
              <Box key={w}>
                <Typography variant="caption" sx={{ color: "var(--color-text3)", fontWeight: 700, letterSpacing: 0.4, px: 1 }}>
                  {WHEN_LABEL[w].toUpperCase()}
                </Typography>
                <Stack sx={{ mt: 0.5, border: "1px solid var(--color-line)", borderRadius: 2, overflow: "hidden" }}>
                  {grouped[w].map((c) => (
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
                      <Checkbox
                        size="small"
                        checked={selected.includes(c.id)}
                        onChange={() => toggleRow(c.id)}
                        onClick={(e) => e.stopPropagation()}
                      />
                      <Stack sx={{ flex: 1, minWidth: 0 }}>
                        <Stack direction="row" spacing={1} alignItems="center">
                          <Typography variant="body2" sx={{ fontWeight: 600 }} noWrap>
                            {c.title}
                          </Typography>
                          {c.projectId ? <Chip size="small" label="Project" sx={{ height: 20 }} /> : null}
                          {c.idleDays != null && c.idleDays > 83 ? (
                            <Chip size="small" color="warning" label="Archives soon" sx={{ height: 20 }} />
                          ) : null}
                        </Stack>
                        <Typography variant="caption" color="text.secondary" noWrap>
                          {c.previewText}
                        </Typography>
                      </Stack>
                      <Typography variant="caption" color="text.secondary">
                        {new Date(c.updatedAt).toLocaleDateString()}
                      </Typography>
                      <IconButton
                        size="small"
                        onClick={(e) => {
                          e.stopPropagation();
                          void chatsApi.patch(c.id, { starred: !c.starred }).then(() => mutate(key));
                        }}
                        aria-label={c.starred ? "Unstar" : "Star"}
                      >
                        <Icon icon={c.starred ? "material-symbols:star-rounded" : "material-symbols:star-outline-rounded"} width={18} />
                      </IconButton>
                      <ChatRowMenu
                        starred={c.starred}
                        onStar={() => void chatsApi.patch(c.id, { starred: !c.starred }).then(() => mutate(key))}
                        onRename={() => setRenameFor(c)}
                        onMove={() => setMoveFor(c)}
                        onShare={() => setShareFor(c)}
                        onExport={() => window.open(`/api/v1/chats/${c.id}:export?fmt=md`, "_blank")}
                        onArchive={() => void chatsApi.archive(c.id).then(() => mutate(key))}
                        onDelete={() => void chatsApi.remove(c.id).then(() => mutate(key))}
                      />
                    </Stack>
                  ))}
                </Stack>
              </Box>
            ),
          )}
        </Stack>
      )}

      <RenameChatDialog
        open={renameFor !== null}
        initial={renameFor?.title ?? ""}
        onClose={() => setRenameFor(null)}
        onSubmit={(title) => {
          if (renameFor) void chatsApi.patch(renameFor.id, { title }).then(() => mutate(key));
        }}
      />
      <MoveToProjectDialog
        open={moveFor !== null}
        onClose={() => setMoveFor(null)}
        onPick={(projectId) => {
          if (moveFor) void chatsApi.patch(moveFor.id, { projectId }).then(() => mutate(key));
        }}
      />
      <ShareChatDialog
        open={shareFor !== null}
        onClose={() => setShareFor(null)}
        onShare={async (scope, invitees) => {
          if (!shareFor) return "";
          const res = await chatsApi.share(shareFor.id, { scope, invitees: invitees.map((n) => ({ id: n, name: n })) });
          return res.url ?? "";
        }}
      />
    </Box>
  );
};

export default ChatListPage;
