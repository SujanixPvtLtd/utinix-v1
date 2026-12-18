import { Box, Button, Stack, Typography } from "@mui/material";
import { useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router";
import useSWR from "swr";
import BulkActionsBar from "components/sections/chat/BulkActionsBar";
import ChatRowMenu from "components/sections/chat/ChatRowMenu";
import MoveToProjectDialog from "components/sections/chat/MoveToProjectDialog";
import RenameChatDialog from "components/sections/chat/RenameChatDialog";
import ShareChatDialog from "components/sections/chat/ShareChatDialog";
import ConfirmDialog from "components/sections/home/ConfirmDialog";
import { ARCHIVE_DAYS, archivesInDays, refreshChatLists } from "components/sections/home/chatListShared";
import {
  Badge,
  Callout,
  GhostLink,
  GroupLabel,
  IconBtn,
  ListTabs,
  Row,
  RowCheck,
  RowList,
  SearchPill,
  Segmented,
  relativeTime,
} from "components/sections/chat/list/ListParts";
import { colorToFg, colorToTone } from "components/sections/projects/ProjectCard";
import StrokeIcon from "components/common/StrokeIcon";
import EmptyState from "components/common/EmptyState";
import { useAuth } from "providers/AuthProvider";
import { paths } from "routes/paths";
import * as chatsApi from "services/api/chats";
import type { ChatPage, ChatSummary, ProjectPage, ProjectSummary } from "services/api/types";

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
  const { data: projects } = useSWR<ProjectPage>("/projects");
  // Use-case demos (mock-only library); absent from the real backend, so nothing renders then.
  const { data: useCases } = useSWR<{ total: number }>("/usecases");
  const demos = useCases?.total ?? 0;
  const items = useMemo(() => data?.items ?? [], [data]);
  const projectOf = (id?: string | null): ProjectSummary | undefined =>
    projects?.items.find((p) => p.id === id);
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
    run(chatsApi.patch(c.id, { starred: c.starred !== true }));
  };

  return (
    <Box sx={{ px: { xs: 2.5, md: 5 }, pt: { xs: 3, md: 4 }, pb: 7, maxWidth: 1280, mx: "auto", display: "flex", flexDirection: "column", gap: 3 }}>
      <Stack direction="row" spacing={2} sx={{ alignItems: "flex-end", justifyContent: "space-between", flexWrap: "wrap" }} useFlexGap>
        <Box>
          <Typography variant="h1" sx={{ fontSize: 30, fontWeight: 700, lineHeight: 1.25 }}>
            Chats
          </Typography>
          <Typography sx={{ mt: "6px", color: "var(--color-text2)", fontSize: 15 }}>
            {all?.items.length ?? 0} conversations in {workspaceName}
            {demos > 0 ? (
              <>
                {" · plus "}
                <Box component={Link} to={paths.useCases} sx={{ color: "var(--color-primary)", textDecoration: "none" }}>
                  {demos} use-case demos
                </Box>
              </>
            ) : null}
          </Typography>
        </Box>
        <Button
          component={Link}
          to={paths.newChat}
          variant="contained"
          startIcon={<StrokeIcon name="plus" />}
          sx={{ height: 38, px: "14px", borderRadius: "8px", fontSize: 14, fontWeight: 500, boxShadow: "none" }}
        >
          New chat
        </Button>
      </Stack>

      <ListTabs
        active="active"
        activeCount={(all?.items.length ?? 0) + demos}
        archivedCount={archived?.items.length ?? 0}
        to={{ active: paths.chats, archived: paths.chatsArchived }}
      />

      <Callout icon="archive" action={<GhostLink to={paths.chatsArchived}>View archived</GhostLink>}>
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
      </Callout>

      <Stack direction="row" spacing={1.5} sx={{ flexWrap: "wrap", alignItems: "center" }} useFlexGap>
        <SearchPill value={q} onChange={setQ} placeholder="Search your chats" label="Search chats" />
        <Segmented value={filter} items={FILTERS} onChange={setFilter} label="Filter chats" />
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
        <>
          {WHEN_ORDER.map((w) =>
            grouped[w].length === 0 ? null : (
              <Stack key={w} component="section" spacing={1}>
                <GroupLabel>{WHEN_LABEL[w]}</GroupLabel>
                <RowList>
                  {grouped[w].map((c) => {
                    const soon = archivesInDays(c.idleDays);
                    const proj = projectOf(c.projectId);
                    return (
                      <Row key={c.id}>
                        <RowCheck checked={selected.includes(c.id)} onChange={() => { toggleRow(c.id); }} label={`Select ${c.title}`} />
                        <Box component={Link} to={paths.chat(c.id)} sx={{ flex: 1, minWidth: 0, color: "var(--color-text)", textDecoration: "none" }}>
                          <Box component="b" sx={{ display: "block", fontSize: 15, fontWeight: 700, lineHeight: 1.5, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
                            {c.title}
                          </Box>
                          <Box component="span" sx={{ fontSize: 13, color: "var(--color-text2)", lineHeight: 1.5 }}>
                            {c.previewText}
                          </Box>
                        </Box>
                        {soon > 0 ? (
                          <>
                            <Badge sx={{ bgcolor: "var(--color-warn-l)", color: "var(--color-warn-t)" }}>
                              <StrokeIcon name="clock" size="xs" />
                              Archives in {soon} days
                            </Badge>
                            <Button size="small" onClick={() => { run(chatsApi.patch(c.id, { keepActive: true })); }} sx={{ height: 32, color: "var(--color-text)", fontSize: 13, fontWeight: 500 }}>
                              Keep active
                            </Button>
                          </>
                        ) : null}
                        {proj ? (
                          <Box component={Link} to={paths.project(proj.id)} sx={{ display: { xs: "none", md: "inline-flex" }, textDecoration: "none" }}>
                            <Badge sx={{ bgcolor: colorToTone[proj.color], color: colorToFg[proj.color] }}>{proj.name}</Badge>
                          </Box>
                        ) : null}
                        <Box component="span" sx={{ width: 80, textAlign: "right", fontSize: 12, color: "var(--color-text3)", display: { xs: "none", md: "block" } }}>
                          {relativeTime(c.updatedAt)}
                        </Box>
                        <IconBtn
                          label={c.starred === true ? "Unstar" : "Star"}
                          icon="star"
                          on={c.starred === true}
                          onClick={() => { star(c); }}
                        />
                        <ChatRowMenu
                          dots
                          starred={c.starred}
                          onStar={() => { star(c); }}
                          onRename={() => { setRenameFor(c); }}
                          onMove={() => { setMoveFor([c.id]); }}
                          onShare={() => { setShareFor(c); }}
                          onExport={() => { window.open(`/api/v1/chats/${c.id}:export?fmt=md`, "_blank", "noopener"); }}
                          onArchive={() => { run(chatsApi.archive(c.id)); }}
                          onDelete={() => { setPending({ kind: "delete", ids: [c.id] }); }}
                        />
                      </Row>
                    );
                  })}
                </RowList>
              </Stack>
            ),
          )}
        </>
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
