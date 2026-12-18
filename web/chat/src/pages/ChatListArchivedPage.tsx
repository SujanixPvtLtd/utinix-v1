import { Icon } from "@iconify/react";
import {
  Alert,
  Box,
  Button,
  Checkbox,
  Chip,
  MenuItem,
  Select,
  Stack,
  Tab,
  Tabs,
  TextField,
  InputAdornment,
  Typography,
} from "@mui/material";
import { useState } from "react";
import { Link, useNavigate } from "react-router";
import useSWR from "swr";
import ThreeDotMenu from "components/common/ThreeDotMenu";
import ConfirmDialog from "components/sections/home/ConfirmDialog";
import { ARCHIVE_DAYS, refreshChatLists, shortDate } from "components/sections/home/chatListShared";
import EmptyState from "components/common/EmptyState";
import { paths } from "routes/paths";
import * as chatsApi from "services/api/chats";
import type { ChatPage, ChatSummary, ProjectPage } from "services/api/types";

type How = "all" | "auto" | "me";

const monthKey = (iso: string): string =>
  new Date(iso).toLocaleDateString("en-IN", { month: "long", year: "numeric" });

const ChatListArchivedPage = (): JSX.Element => {
  const [q, setQ] = useState("");
  const [how, setHow] = useState<How>("all");
  const [project, setProject] = useState("");
  const [selected, setSelected] = useState<string[]>([]);
  const [pending, setPending] = useState<string[] | null>(null);
  const navigate = useNavigate();

  const key = `/chats?tab=archived${q ? `&q=${encodeURIComponent(q)}` : ""}`;
  const { data } = useSWR<ChatPage>(key);
  const { data: allArchived } = useSWR<ChatPage>("/chats?tab=archived");
  const { data: active } = useSWR<ChatPage>("/chats?tab=active");
  const { data: projects } = useSWR<ProjectPage>("/projects");

  const items = (data?.items ?? [])
    .filter((c) => how === "all" || (how === "auto" ? c.archived?.auto === true : c.archived?.auto !== true))
    .filter((c) => project === "" || c.projectId === project)
    .sort((a, b) => new Date(b.archived?.at ?? 0).getTime() - new Date(a.archived?.at ?? 0).getTime());
  const months = [...new Set(items.map((c) => monthKey(c.archived?.at ?? c.updatedAt)))];
  const total = allArchived?.items.length ?? 0;
  const autoCount = (allArchived?.items ?? []).filter((c) => c.archived?.auto === true).length;
  const projectName = (id?: string | null): string | undefined => projects?.items.find((p) => p.id === id)?.name;

  const run = (p: Promise<unknown>): void => {
    void p.then(() => refreshChatLists());
  };
  const toggle = (id: string): void => {
    setSelected((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };
  const restore = (ids: string[], open?: boolean): void => {
    void Promise.all(ids.map((id) => chatsApi.restore(id))).then(() => {
      setSelected([]);
      void refreshChatLists();
      if (open === true && ids[0] !== undefined) void navigate(paths.chat(ids[0]));
    });
  };
  const exportCsv = (list: ChatSummary[]): void => {
    const rows = [
      ["Title", "Project", "Last active", "Archived", "How"],
      ...list.map((c) => [c.title, projectName(c.projectId) ?? "", shortDate(c.updatedAt), shortDate(c.archived?.at ?? c.updatedAt), c.archived?.auto === true ? "Automatically" : "By me"]),
    ];
    const csv = rows.map((r) => r.map((x) => `"${x.replace(/"/g, '""')}"`).join(",")).join("\n");
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([csv], { type: "text/csv" }));
    a.download = "archived-chats.csv";
    a.click();
    setTimeout(() => {
      URL.revokeObjectURL(a.href);
    }, 1000);
  };

  return (
    <Box sx={{ maxWidth: 960, mx: "auto", px: { xs: 2, md: 3 }, py: 4, display: "flex", flexDirection: "column", gap: 2 }}>
      <Stack direction="row" spacing={2} sx={{ alignItems: "flex-end", flexWrap: "wrap" }} useFlexGap>
        <Stack sx={{ flex: 1, minWidth: 220 }}>
          <Typography variant="h4" component="h1" sx={{ fontWeight: 700 }}>
            Archived chats
          </Typography>
          <Typography variant="body2" color="text.secondary">
            {total} chats · readable and searchable; restore one to continue it
          </Typography>
        </Stack>
        <Button
          variant="outlined"
          startIcon={<Icon icon="material-symbols:download-rounded" width={18} />}
          onClick={() => {
            exportCsv(allArchived?.items ?? []);
          }}
        >
          Export all
        </Button>
      </Stack>

      <Tabs value="archived" aria-label="Chat lists" sx={{ minHeight: 40, borderBottom: "1px solid var(--color-line)", "& .MuiTab-root": { minHeight: 40, textTransform: "none" } }}>
        <Tab value="active" label={`Active (${String(active?.items.length ?? 0)})`} component={Link} to={paths.chats} />
        <Tab value="archived" label={`Archived (${String(total)})`} component={Link} to={paths.chatsArchived} />
      </Tabs>

      <Alert severity="info" variant="outlined">
        <b>How archiving works.</b> When a chat has had no new messages for {ARCHIVE_DAYS} days it moves here, with its
        files and artifacts. Nothing is deleted. {autoCount} chats were archived automatically, {total - autoCount} by you.
        Starred chats are never archived automatically.
      </Alert>

      <Stack direction="row" spacing={1.5} sx={{ flexWrap: "wrap", alignItems: "center" }} useFlexGap>
        <TextField
          variant="outlined"
          size="small"
          placeholder="Search archived chats"
          value={q}
          onChange={(e) => {
            setQ(e.target.value);
          }}
          sx={{ flex: "1 1 260px" }}
          slotProps={{
            htmlInput: { "aria-label": "Search archived chats" },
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
          value={how}
          variant="scrollable"
          scrollButtons={false}
          onChange={(_, v: How) => {
            setHow(v);
          }}
          sx={{ minHeight: 40, "& .MuiTab-root": { minHeight: 40, textTransform: "none" } }}
        >
          <Tab value="all" label="All" />
          <Tab value="auto" label="Automatically" />
          <Tab value="me" label="By me" />
        </Tabs>
        <Select
          size="small"
          displayEmpty
          value={project}
          onChange={(e) => {
            setProject(e.target.value);
          }}
          inputProps={{ "aria-label": "Project" }}
          sx={{ minWidth: 160 }}
        >
          <MenuItem value="">All projects</MenuItem>
          {(projects?.items ?? []).map((p) => (
            <MenuItem key={p.id} value={p.id}>
              {p.name}
            </MenuItem>
          ))}
        </Select>
      </Stack>

      {selected.length > 0 ? (
        <Stack direction="row" spacing={1.5} sx={{ alignItems: "center", p: 1.25, border: "1px solid var(--color-line)", borderRadius: 2, bgcolor: "var(--color-surface)" }}>
          <Typography variant="body2" sx={{ fontWeight: 600, flex: 1 }}>
            {selected.length} selected
          </Typography>
          <Button size="small" startIcon={<Icon icon="material-symbols:unarchive-outline-rounded" width={16} />} onClick={() => { restore(selected); }}>
            Restore
          </Button>
          <Button size="small" color="error" startIcon={<Icon icon="material-symbols:delete-outline-rounded" width={16} />} onClick={() => { setPending(selected); }}>
            Delete
          </Button>
          <Button size="small" onClick={() => { setSelected([]); }}>
            Clear
          </Button>
        </Stack>
      ) : null}

      {items.length === 0 ? (
        <EmptyState
          title={total > 0 ? "No archived chats match" : "No archived chats yet"}
          subtitle={total > 0 ? "Change the search or filters." : "Archived chats will land here."}
          icon="material-symbols:inventory-2-outline-rounded"
        />
      ) : (
        <Stack spacing={2}>
          {months.map((m) => (
            <Box key={m} component="section">
              <Typography variant="caption" sx={{ color: "var(--color-text3)", fontWeight: 700, letterSpacing: 0.6, textTransform: "uppercase" }}>
                Archived in {m}
              </Typography>
              <Stack sx={{ mt: 0.5, border: "1px solid var(--color-line)", borderRadius: 3, overflow: "hidden", bgcolor: "var(--color-surface)" }}>
                {items
                  .filter((c) => monthKey(c.archived?.at ?? c.updatedAt) === m)
                  .map((c) => {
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
                            toggle(c.id);
                          }}
                          slotProps={{ input: { "aria-label": `Select ${c.title}` } }}
                        />
                        <Box component={Link} to={paths.chat(c.id)} sx={{ flex: 1, minWidth: 0, color: "var(--color-text)", textDecoration: "none" }}>
                          <Typography sx={{ fontWeight: 600, fontSize: 15 }} noWrap>
                            {c.title}
                          </Typography>
                          <Typography variant="body2" color="text.secondary" noWrap>
                            {c.previewText}
                          </Typography>
                          <Typography variant="caption" sx={{ color: "var(--color-text3)" }}>
                            Last active {shortDate(c.updatedAt)} · archived {shortDate(c.archived?.at ?? c.updatedAt)}{" "}
                            {c.archived?.auto === true ? "automatically" : "by you"}
                          </Typography>
                        </Box>
                        {pName ? (
                          <Chip size="small" label={pName} sx={{ display: { xs: "none", md: "inline-flex" }, bgcolor: "var(--color-primary-l)", color: "var(--color-primary-t)" }} />
                        ) : null}
                        <Button
                          size="small"
                          variant="outlined"
                          startIcon={<Icon icon="material-symbols:unarchive-outline-rounded" width={16} />}
                          onClick={() => {
                            restore([c.id]);
                          }}
                        >
                          Restore
                        </Button>
                        <ThreeDotMenu
                          items={[
                            { key: "open", label: "Open", icon: "material-symbols:visibility-outline-rounded", onClick: () => { void navigate(paths.chat(c.id)); } },
                            { key: "restore", label: "Restore to active chats", icon: "material-symbols:unarchive-outline-rounded", onClick: () => { restore([c.id]); } },
                            { key: "export", label: "Export as Markdown", icon: "material-symbols:download-rounded", onClick: () => { window.open(`/api/v1/chats/${c.id}:export?fmt=md`, "_blank", "noopener"); } },
                            { key: "delete", label: "Delete", icon: "material-symbols:delete-outline-rounded", onClick: () => { setPending([c.id]); }, danger: true, divider: true },
                          ]}
                        />
                      </Stack>
                    );
                  })}
              </Stack>
            </Box>
          ))}
        </Stack>
      )}

      <ConfirmDialog
        open={pending !== null}
        title={`Delete ${pending !== null && pending.length > 1 ? `${String(pending.length)} archived chats` : "this archived chat"}?`}
        text="Deleted chats can't be recovered."
        confirmLabel="Delete"
        onClose={() => {
          setPending(null);
        }}
        onConfirm={() => {
          if (pending === null) return;
          run(pending.length === 1 ? chatsApi.remove(pending[0] ?? "") : chatsApi.bulkDelete(pending));
          setSelected([]);
        }}
      />
    </Box>
  );
};

export default ChatListArchivedPage;
