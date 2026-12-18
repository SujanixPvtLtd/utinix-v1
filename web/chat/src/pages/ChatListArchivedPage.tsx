import { Icon } from "@iconify/react";
import { Box, Button, MenuItem, Select, Stack, Typography } from "@mui/material";
import { useState } from "react";
import { Link, useNavigate } from "react-router";
import useSWR from "swr";
import ThreeDotMenu from "components/common/ThreeDotMenu";
import ConfirmDialog from "components/sections/home/ConfirmDialog";
import { ARCHIVE_DAYS, archivesInDays, refreshChatLists, shortDate } from "components/sections/home/chatListShared";
import {
  Badge,
  Callout,
  GroupLabel,
  IconBtn,
  ListTabs,
  Row,
  RowCheck,
  RowList,
  SearchPill,
  Segmented,
} from "components/sections/chat/list/ListParts";
import { colorToFg, colorToTone } from "components/sections/projects/ProjectCard";
import StrokeIcon from "components/common/StrokeIcon";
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
  const { data: useCases } = useSWR<{ total: number }>("/usecases");
  const { data: assistants } = useSWR<{ items: Array<{ id: string; name: string; icon: string }> }>("/assistants");
  const soonCount = (active?.items ?? []).filter((c) => archivesInDays(c.idleDays) > 0).length;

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

  const kpi = (icon: string, bg: string, fg: string, value: number, label: string, to?: string): JSX.Element => (
    <Box
      {...(to !== undefined ? { component: Link, to } : {})}
      sx={{ display: "flex", gap: "14px", alignItems: "center", p: "18px", borderRadius: "14px", bgcolor: "var(--color-bg2)", color: "inherit", textDecoration: "none" }}
    >
      <Box sx={{ width: 44, height: 44, borderRadius: "50%", display: "flex", alignItems: "center", justifyContent: "center", flex: "none", bgcolor: bg, color: fg }}>
        <StrokeIcon name={icon} size="m" />
      </Box>
      <Box>
        <Box sx={{ fontSize: 24, fontWeight: 700, lineHeight: 1.2 }}>{value}</Box>
        <Box sx={{ fontSize: 12, color: "var(--color-text2)" }}>{label}</Box>
      </Box>
    </Box>
  );

  return (
    <Box sx={{ px: { xs: 2.5, md: 5 }, pt: { xs: 3, md: 4 }, pb: 7, maxWidth: 1280, mx: "auto", display: "flex", flexDirection: "column", gap: 3 }}>
      <Stack direction="row" spacing={2} sx={{ alignItems: "flex-end", justifyContent: "space-between", flexWrap: "wrap" }} useFlexGap>
        <Box>
          <Typography variant="h1" sx={{ fontSize: 30, fontWeight: 700, lineHeight: 1.25 }}>
            Archived chats
          </Typography>
          <Typography sx={{ mt: "6px", color: "var(--color-text2)", fontSize: 15 }}>
            {total} chats · readable and searchable; restore one to continue it
          </Typography>
        </Box>
        <Button
          variant="outlined"
          startIcon={<StrokeIcon name="dl" />}
          onClick={() => {
            exportCsv(allArchived?.items ?? []);
          }}
          sx={{ height: 38, px: "14px", borderRadius: "8px", fontSize: 14, fontWeight: 500, color: "var(--color-text)", borderColor: "var(--color-line)" }}
        >
          Export all
        </Button>
      </Stack>

      <ListTabs
        active="archived"
        activeCount={(active?.items.length ?? 0) + (useCases?.total ?? 0)}
        archivedCount={total}
        to={{ active: paths.chats, archived: paths.chatsArchived }}
      />

      <Box sx={{ display: "grid", gap: 2, gridTemplateColumns: { xs: "1fr", md: "repeat(3, minmax(0, 1fr))" } }}>
        {kpi("clock", "var(--color-primary-l)", "var(--color-primary-t)", autoCount, `Archived automatically after ${String(ARCHIVE_DAYS)} days`)}
        {kpi("archive", "var(--color-secondary-l)", "var(--color-secondary-t)", total - autoCount, "Archived by you")}
        {kpi("alert", "var(--color-warn-l)", "var(--color-warn-t)", soonCount, "Will be archived in the next 7 days", paths.chats)}
      </Box>

      <Callout icon="info" top>
        <b>How archiving works.</b> When a chat has had no new messages for {ARCHIVE_DAYS} days it moves here, with its
        files and artifacts. Nothing is deleted: your organisation keeps archived chats for 7 years under its records
        policy. Starred chats and chats in shared projects are never archived automatically.{" "}
        <Link to={paths.settings("privacy")}>Archive settings</Link>
      </Callout>

      <Stack direction="row" spacing={1.5} sx={{ flexWrap: "wrap", alignItems: "center" }} useFlexGap>
        <SearchPill value={q} onChange={setQ} placeholder="Search archived chats" label="Search archived chats" />
        <Segmented
          value={how}
          items={[
            ["all", "All"],
            ["auto", "Automatically"],
            ["me", "By me"],
          ]}
          onChange={setHow}
          label="Archived how"
        />
        <Select
          size="small"
          displayEmpty
          value={project}
          onChange={(e) => {
            setProject(e.target.value);
          }}
          inputProps={{ "aria-label": "Project" }}
          sx={{ minWidth: 160, height: 40, borderRadius: "8px", fontSize: 14, bgcolor: "var(--color-surface)" }}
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
        <Stack direction="row" spacing={1.5} sx={{ alignItems: "center", p: "10px 14px", borderRadius: "14px", bgcolor: "var(--color-surface)", border: "1px solid var(--color-line)" }}>
          <Typography variant="body2" sx={{ fontWeight: 600, flex: 1 }}>
            {selected.length} selected
          </Typography>
          <Button size="small" startIcon={<Icon icon="material-symbols:restore-rounded" width={16} />} onClick={() => { restore(selected); }}>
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
        <>
          {months.map((m) => (
            <Stack key={m} component="section" spacing={1}>
              <GroupLabel>Archived in {m}</GroupLabel>
              <RowList>
                {items
                  .filter((c) => monthKey(c.archived?.at ?? c.updatedAt) === m)
                  .map((c) => {
                    const proj = projects?.items.find((p) => p.id === c.projectId);
                    const asst = assistants?.items.find((x) => x.id === c.assistantId);
                    return (
                      <Row key={c.id}>
                        <RowCheck checked={selected.includes(c.id)} onChange={() => { toggle(c.id); }} label={`Select ${c.title}`} />
                        <Box component={Link} to={paths.chat(c.id)} sx={{ flex: 1, minWidth: 0, color: "var(--color-text)", textDecoration: "none" }}>
                          <Box component="b" sx={{ display: "block", fontSize: 15, fontWeight: 700, lineHeight: 1.5, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
                            {c.title}
                          </Box>
                          <Box component="span" sx={{ display: "block", fontSize: 13, color: "var(--color-text2)", lineHeight: 1.5, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
                            {c.previewText}
                          </Box>
                          <Box component="span" sx={{ fontSize: 12, color: "var(--color-text3)" }}>
                            Last active {shortDate(c.updatedAt)} · archived {shortDate(c.archived?.at ?? c.updatedAt)}{" "}
                            {c.archived?.auto === true ? "automatically" : "by you"}
                            {c.messageCount !== undefined ? ` · ${String(c.messageCount)} messages` : ""}
                          </Box>
                        </Box>
                        {asst ? (
                          <Box sx={{ display: { xs: "none", md: "inline-flex" } }}>
                            <Badge>
                              <Icon icon={asst.icon} width={14} />
                              {asst.name}
                            </Badge>
                          </Box>
                        ) : null}
                        {proj ? (
                          <Box component={Link} to={paths.project(proj.id)} sx={{ display: { xs: "none", md: "inline-flex" }, textDecoration: "none" }}>
                            <Badge sx={{ bgcolor: colorToTone[proj.color], color: colorToFg[proj.color] }}>{proj.name}</Badge>
                          </Box>
                        ) : null}
                        <Button
                          size="small"
                          variant="outlined"
                          startIcon={<StrokeIcon name="retry" size="xs" />}
                          onClick={() => {
                            restore([c.id]);
                          }}
                          sx={{ height: 32, px: "10px", borderRadius: "8px", fontSize: 13, fontWeight: 500, color: "var(--color-text)", borderColor: "var(--color-line)" }}
                        >
                          Restore
                        </Button>
                        <ThreeDotMenu
                          renderTrigger={(open) => <IconBtn label="More actions" icon="more" onClick={open} />}
                          items={[
                            { key: "open", label: "Open", icon: "material-symbols:visibility-outline-rounded", onClick: () => { void navigate(paths.chat(c.id)); } },
                            { key: "restore", label: "Restore to active chats", icon: "material-symbols:restore-rounded", onClick: () => { restore([c.id]); } },
                            { key: "export", label: "Export as Markdown", icon: "material-symbols:download-rounded", onClick: () => { window.open(`/api/v1/chats/${c.id}:export?fmt=md`, "_blank", "noopener"); } },
                            { key: "delete", label: "Delete", icon: "material-symbols:delete-outline-rounded", onClick: () => { setPending([c.id]); }, danger: true, divider: true },
                          ]}
                        />
                      </Row>
                    );
                  })}
              </RowList>
            </Stack>
          ))}
        </>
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
