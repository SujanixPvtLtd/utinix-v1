import { Icon } from "@iconify/react";
import {
  Alert,
  Box,
  Button,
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
import { Link, useSearchParams } from "react-router";
import { useSnackbar } from "notistack";
import { mockEnabled } from "config";
import useSWR from "swr";
import BulkActionsBar from "components/sections/chat/BulkActionsBar";
import ChatRowMenu from "components/sections/chat/ChatRowMenu";
import MoveToProjectDialog from "components/sections/chat/MoveToProjectDialog";
import RenameChatDialog from "components/sections/chat/RenameChatDialog";
import ShareChatDialog from "components/sections/chat/ShareChatDialog";
import ConfirmDialog from "components/sections/home/ConfirmDialog";
import { ARCHIVE_DAYS, archivesInDays, refreshChatLists, shortDate } from "components/sections/home/chatListShared";
import EmptyState from "components/common/EmptyState";
import { useAuth } from "providers/AuthProvider";
import { paths } from "routes/paths";
import * as chatsApi from "services/api/chats";
import type { ChatPage, ChatSummary, ProjectPage } from "services/api/types";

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
  thisWeek: "Earlier this week",
  older: "Older",
};

type Pending = { kind: "delete"; ids: string[] } | null;

const ChatListPage = (): JSX.Element => {
  const [filter, setFilter] = useState<Filter>("all");
  const [searchParams] = useSearchParams();
  const [q, setQ] = useState(searchParams.get("q") ?? "");
  const [selected, setSelected] = useState<string[]>([]);
  const [renameFor, setRenameFor] = useState<ChatSummary | null>(null);
  const [moveFor, setMoveFor] = useState<string[] | null>(null);
  const [shareFor, setShareFor] = useState<ChatSummary | null>(null);
  const [pending, setPending] = useState<Pending>(null);
  const { enqueueSnackbar } = useSnackbar();
  const { workspaces, activeWorkspaceId } = useAuth();
  const workspaceName = workspaces.find((w) => w.id === activeWorkspaceId)?.name ?? "your workspace";

  const params = new URLSearchParams({ tab: "active" });
  if (filter === "starred") params.set("starred", "true");
  if (filter === "in-projects") params.set("project", "in");
  if (filter === "no-project") params.set("project", "out");
  if (q) params.set("q", q);
  const key = `/chats?${params.toString()}`;
  const { data } = useSWR<ChatPage>(key);
  const { data: all } = useSWR<ChatPage>("/chats?tab=active");
  const { data: archived } = useSWR<ChatPage>("/chats?tab=archived");
  // Projects have no backend in P0 (DNR-06): the real build asks for none.
  const { data: projects } = useSWR<ProjectPage>(mockEnabled ? "/projects" : null);
  const items = useMemo(() => data?.items ?? [], [data]);
  const projectName = (id?: string | null): string | undefined =>
    projects?.items.find((p) => p.id === id)?.name;
  const soonCount = (all?.items ?? []).filter((c) => archivesInDays(c.idleDays) > 0).length;

  const grouped = useMemo(() => {
    const groups: Record<ChatSummary["when"], ChatSummary[]> = { today: [], yesterday: [], thisWeek: [], older: [] };
    items.forEach((c) => {
      groups[c.when].push(c);
    });
    return groups;
  }, [items]);

  const run = (p: Promise<unknown>): void => {
    void p.then(() => refreshChatLists());
  };
  const toggleRow = (id: string): void => {
    setSelected((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };
  const clearSelected = (): void => {
    setSelected([]);
  };
  const star = (c: ChatSummary): void => {
    const starring = c.starred !== true;
    // On success every /chats list refetches, so the side panel's Starred group follows.
    void chatsApi.patch(c.id, { starred: starring }).then(
      () => refreshChatLists(),
      () => {
        enqueueSnackbar(starring ? "Could not star the chat" : "Could not unstar the chat", { variant: "error" });
      },
    );
  };

  return (
    <Box sx={{ maxWidth: 960, mx: "auto", px: { xs: 2, md: 3 }, py: 4, display: "flex", flexDirection: "column", gap: 2 }}>
      <Stack direction="row" spacing={2} sx={{ alignItems: "flex-end", flexWrap: "wrap" }} useFlexGap>
        <Stack sx={{ flex: 1, minWidth: 220 }}>
          <Typography variant="h4" component="h1" sx={{ fontWeight: 700 }}>
            Chats
          </Typography>
          <Typography variant="body2" color="text.secondary">
            {all?.items.length ?? 0} conversations in {workspaceName}
          </Typography>
        </Stack>
        <Button
          component={Link}
          to={paths.newChat}
          variant="contained"
          startIcon={<Icon icon="material-symbols:add-rounded" width={18} />}
        >
          New chat
        </Button>
      </Stack>

      <Tabs value="active" aria-label="Chat lists" sx={{ minHeight: 40, borderBottom: "1px solid var(--color-line)", "& .MuiTab-root": { minHeight: 40, textTransform: "none" } }}>
        <Tab value="active" label={`Active (${String(all?.items.length ?? 0)})`} component={Link} to={paths.chats} />
        <Tab value="archived" label={`Archived (${String(archived?.items.length ?? 0)})`} component={Link} to={paths.chatsArchived} />
      </Tabs>

      <Alert
        severity="info"
        variant="outlined"
        icon={<Icon icon="material-symbols:inventory-2-outline-rounded" width={20} />}
        action={
          <Button component={Link} to={paths.chatsArchived} size="small" color="inherit">
            View archived
          </Button>
        }
      >
        Chats with no activity for <b>{ARCHIVE_DAYS} days</b> move to Archived automatically.
        {soonCount > 0 ? (
          <>
            {" "}
            <b>
              {soonCount} chat{soonCount > 1 ? "s" : ""}
            </b>{" "}
            will be archived in the next 7 days.
          </>
        ) : null}
      </Alert>

      <Stack direction="row" spacing={1.5} sx={{ flexWrap: "wrap", alignItems: "center" }} useFlexGap>
        <TextField
          variant="outlined"
          size="small"
          placeholder="Search your chats"
          value={q}
          onChange={(e) => {
            setQ(e.target.value);
          }}
          sx={{ flex: "1 1 280px" }}
          slotProps={{
            htmlInput: { "aria-label": "Search chats" },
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
          variant="scrollable"
          scrollButtons={false}
          onChange={(_, v: Filter) => {
            setFilter(v);
          }}
          sx={{ minHeight: 40, "& .MuiTab-root": { minHeight: 40, textTransform: "none" } }}
        >
          {FILTERS.map(([v, l]) => (
            <Tab key={v} label={l} value={v} />
          ))}
        </Tabs>
      </Stack>

      <BulkActionsBar
        count={selected.length}
        onMove={() => {
          setMoveFor(selected);
        }}
        onArchive={() => {
          run(chatsApi.bulkArchive(selected));
          clearSelected();
        }}
        onDelete={() => {
          setPending({ kind: "delete", ids: selected });
        }}
        onClear={clearSelected}
      />

      {items.length === 0 ? (
        <EmptyState title="No chats match" subtitle="Change the filter or search, or start a new chat." icon="material-symbols:search-rounded" />
      ) : (
        <Stack spacing={2}>
          {WHEN_ORDER.map((w) =>
            grouped[w].length === 0 ? null : (
              <Box key={w} component="section">
                <Typography variant="caption" sx={{ color: "var(--color-text3)", fontWeight: 700, letterSpacing: 0.6, textTransform: "uppercase" }}>
                  {WHEN_LABEL[w]}
                </Typography>
                <Stack sx={{ mt: 0.5, border: "1px solid var(--color-line)", borderRadius: 3, overflow: "hidden", bgcolor: "var(--color-surface)" }}>
                  {grouped[w].map((c) => {
                    const soon = archivesInDays(c.idleDays);
                    const pName = projectName(c.projectId);
                    return (
                      <Stack
                        key={c.id}
                        direction="row"
                        spacing={1.5}
                        sx={{
                          alignItems: "center",
                          px: 2,
                          py: 1,
                          borderBottom: "1px solid var(--color-line)",
                          "&:last-of-type": { borderBottom: 0 },
                          "&:hover": { background: "var(--color-bg2)" },
                        }}
                      >
                        <Checkbox
                          size="small"
                          checked={selected.includes(c.id)}
                          onChange={() => {
                            toggleRow(c.id);
                          }}
                          slotProps={{ input: { "aria-label": `Select ${c.title}` } }}
                        />
                        <Box
                          component={Link}
                          to={paths.chat(c.id)}
                          sx={{ flex: 1, minWidth: 0, color: "var(--color-text)", textDecoration: "none" }}
                        >
                          <Typography sx={{ fontWeight: 600, fontSize: 15 }} noWrap>
                            {c.title}
                          </Typography>
                          <Typography variant="body2" color="text.secondary" noWrap>
                            {c.previewText}
                          </Typography>
                        </Box>
                        {soon > 0 ? (
                          <>
                            <Chip
                              size="small"
                              color="warning"
                              icon={<Icon icon="material-symbols:schedule-outline-rounded" width={14} />}
                              label={`Archives in ${String(soon)} days`}
                              sx={{ display: { xs: "none", md: "inline-flex" } }}
                            />
                            <Button
                              size="small"
                              onClick={() => {
                                run(chatsApi.patch(c.id, { keepActive: true }));
                              }}
                            >
                              Keep active
                            </Button>
                          </>
                        ) : null}
                        {pName ? (
                          <Chip
                            size="small"
                            clickable
                            component={Link}
                            to={paths.project(c.projectId ?? "")}
                            label={pName}
                            sx={{ display: { xs: "none", md: "inline-flex" }, bgcolor: "var(--color-primary-l)", color: "var(--color-primary-t)" }}
                          />
                        ) : null}
                        <Typography variant="caption" color="text.secondary" sx={{ width: 64, textAlign: "right", display: { xs: "none", md: "block" } }}>
                          {shortDate(c.updatedAt)}
                        </Typography>
                        <IconButton
                          size="small"
                          onClick={() => {
                            star(c);
                          }}
                          aria-label={c.starred === true ? "Unstar" : "Star"}
                          sx={{ color: c.starred === true ? "var(--color-secondary)" : "var(--color-text3)" }}
                        >
                          <Icon icon={c.starred === true ? "material-symbols:star-rounded" : "material-symbols:star-outline-rounded"} width={18} />
                        </IconButton>
                        <ChatRowMenu
                          starred={c.starred}
                          onStar={() => {
                            star(c);
                          }}
                          onRename={() => {
                            setRenameFor(c);
                          }}
                          onMove={() => {
                            setMoveFor([c.id]);
                          }}
                          onShare={() => {
                            setShareFor(c);
                          }}
                          onExport={() => {
                            window.open(`/api/v1/chats/${c.id}:export?fmt=md`, "_blank", "noopener");
                          }}
                          onArchive={() => {
                            run(chatsApi.archive(c.id));
                          }}
                          onDelete={() => {
                            setPending({ kind: "delete", ids: [c.id] });
                          }}
                        />
                      </Stack>
                    );
                  })}
                </Stack>
              </Box>
            ),
          )}
        </Stack>
      )}

      <RenameChatDialog
        open={renameFor !== null}
        initial={renameFor?.title ?? ""}
        onClose={() => {
          setRenameFor(null);
        }}
        onSubmit={(title) => {
          if (renameFor) run(chatsApi.patch(renameFor.id, { title }));
        }}
      />
      <MoveToProjectDialog
        open={moveFor !== null}
        onClose={() => {
          setMoveFor(null);
        }}
        onPick={(projectId) => {
          if (moveFor) run(Promise.all(moveFor.map((id) => chatsApi.patch(id, { projectId }))));
          clearSelected();
        }}
      />
      <ShareChatDialog
        open={shareFor !== null}
        onClose={() => {
          setShareFor(null);
        }}
        onShare={async (scope, invitees) => {
          if (!shareFor) return "";
          const res = await chatsApi.share(shareFor.id, { scope, invitees: invitees.map((n) => ({ id: n, name: n })) });
          return res.url ?? "";
        }}
      />
      <ConfirmDialog
        open={pending !== null}
        title={`Delete ${pending !== null && pending.ids.length > 1 ? `${String(pending.ids.length)} chats` : "chat"}?`}
        text="Deleted chats can't be recovered. Artifacts made in them are kept."
        confirmLabel="Delete"
        onClose={() => {
          setPending(null);
        }}
        onConfirm={() => {
          if (pending === null) return;
          run(pending.ids.length === 1 ? chatsApi.remove(pending.ids[0] ?? "") : chatsApi.bulkDelete(pending.ids));
          clearSelected();
        }}
      />
    </Box>
  );
};

export default ChatListPage;
