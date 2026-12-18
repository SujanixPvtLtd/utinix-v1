import { useState } from "react";
import { Link as RouterLink, useNavigate, useParams } from "react-router";
import useSWR, { useSWRConfig } from "swr";
import { useSnackbar } from "notistack";
import { Icon } from "@iconify/react";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import IconButton from "@mui/material/IconButton";
import Menu from "@mui/material/Menu";
import MenuItem from "@mui/material/MenuItem";
import Paper from "@mui/material/Paper";
import Stack from "@mui/material/Stack";
import TextField from "@mui/material/TextField";
import Typography from "@mui/material/Typography";
import EmptyState from "components/common/EmptyState";
import AvatarBubble from "components/common/AvatarBubble";
import PublishDialog from "components/sections/artifacts/PublishDialog";
import ShareArtifactDialog from "components/sections/artifacts/ShareArtifactDialog";
import ArtifactPreview from "components/sections/artifacts/ArtifactPreview";
import { btnNeutralSx } from "components/sections/projects/refStyles";
import ConfirmDialog from "components/sections/projects/ConfirmDialog";
import { typeIcon } from "components/sections/artifacts/ArtifactCard";
import { paths } from "routes/paths";
import { relativeTime } from "lib/relativeTime";
import {
  addArtifactComment,
  deleteArtifact,
  duplicateArtifact,
  exportArtifact,
  publishArtifact,
  restoreArtifactVersion,
  shareArtifact,
  type ArtifactDetail,
} from "services/api/artifacts";
import type { Comment, Page, ArtifactVersion, UserRef } from "services/api/types";

type ViewTab = "preview" | "source";

const downloadText = (name: string, text: string): void => {
  const url = URL.createObjectURL(new Blob([text], { type: "text/plain;charset=utf-8" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  URL.revokeObjectURL(url);
};

const DetailRow = ({ label, children }: { label: string; children: React.ReactNode }): JSX.Element => (
  <Stack direction="row" spacing={1.5} sx={{ alignItems: "center", fontSize: 14 }}>
    <Typography variant="body2" sx={{ color: "text.secondary", width: 90, flexShrink: 0 }}>{label}</Typography>
    <Box sx={{ minWidth: 0 }}>{children}</Box>
  </Stack>
);

const linkSx = { color: "primary.main", textDecoration: "none" } as const;
const cardSx = { p: 2.25, borderRadius: "14px", bgcolor: "var(--color-bg2)" } as const;

const ArtifactDetailPage = (): JSX.Element => {
  const { id = "" } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { mutate } = useSWRConfig();
  const { enqueueSnackbar } = useSnackbar();
  const [viewVersion, setViewVersion] = useState<number | null>(null);
  const [tab, setTab] = useState<ViewTab>("preview");
  const [publishOpen, setPublishOpen] = useState(false);
  const [shareOpen, setShareOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [verAnchor, setVerAnchor] = useState<HTMLElement | null>(null);
  const [dlAnchor, setDlAnchor] = useState<HTMLElement | null>(null);
  const [moreAnchor, setMoreAnchor] = useState<HTMLElement | null>(null);
  const [comment, setComment] = useState("");

  const detailKey = id === "" ? null : `/artifacts/${id}${viewVersion === null ? "" : `?version=${String(viewVersion)}`}`;
  const { data, error, isLoading } = useSWR<ArtifactDetail, Error>(detailKey);
  const { data: versions } = useSWR<Page<ArtifactVersion>>(id === "" ? null : `/artifacts/${id}/versions`);
  const { data: comments } = useSWR<Page<Comment>>(id === "" ? null : `/artifacts/${id}/comments`);
  const { data: candidates } = useSWR<Page<UserRef>>(shareOpen ? `/artifacts/${id}/candidates` : null);

  const refresh = async (): Promise<void> => {
    await mutate((k) => typeof k === "string" && k.startsWith("/artifact"));
  };
  const fail = (): void => {
    enqueueSnackbar("Something went wrong. Try again.", { variant: "error" });
  };

  if (error !== undefined && data === undefined) {
    return (
      <Box sx={{ px: 5, py: 6 }}>
        <EmptyState
          title="Artifact not found"
          subtitle="It may have been deleted, or you no longer have access."
          icon="material-symbols:grid-view-outline-rounded"
          action={{ label: "Back to artifacts", onClick: () => void navigate(paths.artifacts()) }}
        />
      </Box>
    );
  }

  const versionList = versions?.items ?? [];
  const latest = data?.versions ?? 1;
  const current = viewVersion ?? latest;
  const hasPreview = (data?.preview.length ?? 0) > 0;
  const activeTab: ViewTab = hasPreview ? tab : "source";

  const download = async (format: "md" | "txt"): Promise<void> => {
    setDlAnchor(null);
    if (data === undefined) return;
    try {
      await exportArtifact(id, format);
      downloadText(`${data.title}.${format}`, data.code ?? "");
      enqueueSnackbar(`Downloaded ${data.title}.${format}`, { variant: "success" });
    } catch {
      fail();
    }
  };

  const restore = async (n: number): Promise<void> => {
    try {
      await restoreArtifactVersion(id, n);
      setViewVersion(null);
      await refresh();
      enqueueSnackbar(`Restored version ${String(n)} as a new version`, { variant: "success" });
    } catch {
      fail();
    }
  };

  const addComment = async (): Promise<void> => {
    if (comment.trim() === "") return;
    try {
      await addArtifactComment(id, comment.trim());
      setComment("");
      await refresh();
      enqueueSnackbar("Comment added", { variant: "success" });
    } catch {
      fail();
    }
  };

  const duplicate = async (): Promise<void> => {
    setMoreAnchor(null);
    try {
      const copy = await duplicateArtifact(id);
      await refresh();
      enqueueSnackbar("Duplicated", { variant: "success" });
      void navigate(paths.artifact(copy.id));
    } catch {
      fail();
    }
  };

  return (
    <Box sx={{ px: { xs: 2.5, md: 5 }, py: { xs: 3, md: 4 }, maxWidth: 1400, mx: "auto" }}>
      <Box sx={{ display: "flex", flexWrap: "wrap", gap: 2, alignItems: "flex-end", justifyContent: "space-between", mb: 3 }}>
        <Box sx={{ minWidth: 0 }}>
          <Stack direction="row" sx={{ gap: 1.25, alignItems: "center" }}>
            {data !== undefined && (
              <Box component="span" sx={{ display: "inline-flex", alignItems: "center", gap: 0.5, fontSize: 12, fontWeight: 500, px: "9px", py: "2px", borderRadius: "99px", bgcolor: "var(--color-primary-l)", color: "var(--color-primary-t)" }}>
                <Icon icon={typeIcon[data.type]} width={14} />{data.type}
              </Box>
            )}
            {data?.visibility !== undefined && (
              <Box component="span" sx={{ display: "inline-flex", fontSize: 12, fontWeight: 500, px: "9px", py: "2px", borderRadius: "99px", bgcolor: "var(--color-bg2)", color: "var(--color-text2)" }}>{data.visibility}</Box>
            )}
          </Stack>
          <Typography component="h1" sx={{ mt: 1, fontSize: 30, fontWeight: 700, lineHeight: 1.25 }}>
            {data?.title ?? (isLoading ? "Loading..." : "Artifact")}
          </Typography>
        </Box>
        <Stack direction="row" useFlexGap sx={{ flexWrap: "wrap", alignItems: "center", gap: 1.25 }}>
          {hasPreview && (
            <Box role="tablist" aria-label="View" sx={{ display: "inline-flex", p: "3px", borderRadius: "10px", bgcolor: "var(--color-bg3)" }}>
              {(["preview", "source"] as const).map((t) => (
                <Box
                  key={t}
                  component="button"
                  type="button"
                  role="tab"
                  aria-selected={activeTab === t}
                  onClick={() => { setTab(t); }}
                  sx={{
                    height: 30, px: 1.5, border: 0, borderRadius: "8px", fontSize: 13, fontFamily: "inherit", cursor: "pointer",
                    bgcolor: activeTab === t ? "var(--color-surface)" : "transparent",
                    color: activeTab === t ? "var(--color-text)" : "var(--color-text2)",
                    fontWeight: activeTab === t ? 600 : 400,
                    boxShadow: activeTab === t ? "0 1px 2px rgba(0,0,0,.08)" : "none",
                  }}
                >
                  {t === "preview" ? "Preview" : "Source"}
                </Box>
              ))}
            </Box>
          )}
          <Button
            variant="outlined"
            sx={btnNeutralSx}
            aria-haspopup="menu"
            onClick={(e) => { setVerAnchor(e.currentTarget); }}
            endIcon={<Icon icon="material-symbols:keyboard-arrow-down-rounded" width={14} />}
          >
            Version {current}
          </Button>
          <Button variant="outlined" sx={btnNeutralSx} onClick={(e) => { setDlAnchor(e.currentTarget); }} aria-haspopup="menu" startIcon={<Icon icon="material-symbols:download-rounded" width={16} />}>
            Download
          </Button>
          <Button variant="outlined" sx={btnNeutralSx} onClick={() => { setShareOpen(true); }} startIcon={<Icon icon="material-symbols:ios-share-rounded" width={16} />}>
            Share
          </Button>
          <Button variant="contained" onClick={() => { setPublishOpen(true); }}>Publish</Button>
          <IconButton aria-label="More actions" onClick={(e) => { setMoreAnchor(e.currentTarget); }}>
            <Icon icon="material-symbols:more-horiz" width={22} />
          </IconButton>
        </Stack>
      </Box>

      <Menu anchorEl={verAnchor} open={verAnchor !== null} onClose={() => { setVerAnchor(null); }}>
        {versionList.map((v) => (
          <MenuItem key={v.version} selected={v.version === current} onClick={() => { setViewVersion(v.version === latest ? null : v.version); setVerAnchor(null); }}>
            Version {v.version}{v.version === latest ? " (latest)" : ""}
          </MenuItem>
        ))}
      </Menu>
      <Menu anchorEl={dlAnchor} open={dlAnchor !== null} onClose={() => { setDlAnchor(null); }}>
        <MenuItem onClick={() => void download("md")}>Markdown (.md)</MenuItem>
        <MenuItem onClick={() => void download("txt")}>Plain text (.txt)</MenuItem>
      </Menu>
      <Menu anchorEl={moreAnchor} open={moreAnchor !== null} onClose={() => { setMoreAnchor(null); }}>
        <MenuItem onClick={() => void duplicate()}>Duplicate</MenuItem>
        <MenuItem onClick={() => { setMoreAnchor(null); setDeleteOpen(true); }} sx={{ color: "error.main" }}>Delete</MenuItem>
      </Menu>

      <Box sx={{ display: "grid", gap: 3, gridTemplateColumns: { xs: "minmax(0, 1fr)", md: "minmax(0, 1fr) 320px" }, alignItems: "start" }}>
        <Paper elevation={0} sx={{ p: 3, minHeight: 520, borderRadius: "14px", bgcolor: "var(--color-bg2)" }}>
          {activeTab === "preview" ? (
            <Box sx={{ bgcolor: "var(--color-surface)", borderRadius: "6px", boxShadow: "0 1px 2px rgba(0,0,0,.08)", px: 6, py: 5.5, maxWidth: 680, mx: "auto", fontSize: 14.5, lineHeight: 1.65 }}>
              <ArtifactPreview
                blocks={data?.preview ?? []}
                {...(current !== latest && { versionLabel: `Showing version ${String(current)} of ${String(latest)}` })}
              />
            </Box>
          ) : (
            <>
              <Stack direction="row" sx={{ justifyContent: "space-between", alignItems: "center", mb: 1 }}>
                <Typography variant="caption" sx={{ color: "text.secondary" }}>{data?.lang ?? "Source"}</Typography>
                <Button
                  size="small"
                  startIcon={<Icon icon="material-symbols:content-copy-outline-rounded" width={14} />}
                  onClick={() => {
                    void navigator.clipboard.writeText(data?.code ?? "").then(() => enqueueSnackbar("Copied", { variant: "success" }));
                  }}
                >
                  Copy
                </Button>
              </Stack>
              <Box
                component="pre"
                sx={{ m: 0, p: 2, borderRadius: 2, bgcolor: "var(--color-code-bg)", color: "var(--color-code-t)", overflowX: "auto", fontSize: 13, lineHeight: 1.55, fontFamily: "var(--font-mono)" }}
              >
                {data?.code ?? ""}
              </Box>
            </>
          )}
        </Paper>

        <Stack spacing={2}>
          <Paper elevation={0} sx={cardSx}>
            <Typography component="h3" sx={{ fontSize: 16, fontWeight: 600, lineHeight: 1.25, mb: 1.25 }}>Details</Typography>
            <Stack spacing={1.25}>
              <DetailRow label="Created in">
                {data?.chatId !== undefined && data.chatTitle !== undefined
                  ? <Typography component={RouterLink} to={paths.chat(data.chatId)} variant="body2" sx={linkSx}>{data.chatTitle}</Typography>
                  : "-"}
              </DetailRow>
              <DetailRow label="Project">
                {data?.projectId != null && data.projectName !== undefined
                  ? <Typography component={RouterLink} to={paths.project(data.projectId)} variant="body2" sx={linkSx}>{data.projectName}</Typography>
                  : "-"}
              </DetailRow>
              <DetailRow label="Author">
                {data?.by !== undefined && (
                  <Stack direction="row" spacing={1} sx={{ alignItems: "center" }}>
                    <AvatarBubble name={data.by.name} size={22} bg={data.by.colorBg ?? "var(--color-primary-l)"} fg={data.by.colorFg ?? "var(--color-primary-t)"} />
                    <Typography variant="body2">{data.by.name}</Typography>
                  </Stack>
                )}
              </DetailRow>
              <DetailRow label="Updated"><Typography variant="body2">{relativeTime(data?.updatedAt)}</Typography></DetailRow>
              <DetailRow label="Access"><Typography variant="body2">{data?.visibility ?? "-"}</Typography></DetailRow>
            </Stack>
          </Paper>

          <Paper elevation={0} sx={cardSx}>
            <Typography component="h3" sx={{ fontSize: 16, fontWeight: 600, lineHeight: 1.25, mb: 1.25 }}>Versions</Typography>
            <Stack spacing={0.5}>
              {versionList.map((v) => (
                <Stack
                  key={v.version}
                  direction="row"
                  spacing={1.25}
                  sx={{ alignItems: "center", p: 1.25, borderRadius: 2, bgcolor: v.version === current ? "var(--color-surface)" : "transparent" }}
                >
                  <Box sx={{ width: 8, height: 8, borderRadius: "50%", flexShrink: 0, bgcolor: v.version === current ? "var(--color-primary)" : "var(--color-mute)" }} />
                  <Box
                    component="button"
                    type="button"
                    onClick={() => { setViewVersion(v.version === latest ? null : v.version); }}
                    sx={{ flex: 1, minWidth: 0, textAlign: "left", background: "none", border: 0, p: 0, font: "inherit", color: "inherit", cursor: "pointer" }}
                  >
                    <Typography variant="body2" sx={{ fontWeight: 500 }}>
                      Version {v.version}{v.version === latest ? " (latest)" : ""}
                    </Typography>
                    <Typography variant="caption" sx={{ color: "text.secondary" }} noWrap component="div">
                      {relativeTime(v.at)} - {v.by?.name ?? ""}{v.note !== undefined ? ` - ${v.note}` : ""}
                    </Typography>
                  </Box>
                  {v.version !== latest && (
                    <Button size="small" onClick={() => void restore(v.version)}>Restore</Button>
                  )}
                </Stack>
              ))}
            </Stack>
          </Paper>

          <Paper elevation={0} sx={cardSx}>
            <Stack direction="row" spacing={1} sx={{ mb: 1.5, alignItems: "baseline" }}>
              <Typography component="h3" sx={{ fontSize: 16, fontWeight: 600, lineHeight: 1.25 }}>Comments</Typography>
              <Typography sx={{ color: "var(--color-text3)" }}>{comments?.items.length ?? 0}</Typography>
            </Stack>
            <Stack spacing={1.5}>
              {(comments?.items ?? []).map((c) => (
                <Stack key={c.id} direction="row" spacing={1.25}>
                  <AvatarBubble name={c.by.name} size={28} bg={c.by.colorBg ?? "var(--color-primary-l)"} fg={c.by.colorFg ?? "var(--color-primary-t)"} />
                  <Box>
                    <Typography variant="body2"><b>{c.by.name}</b> <Typography component="span" variant="caption" sx={{ color: "var(--color-text3)" }}>{relativeTime(c.at)}</Typography></Typography>
                    <Typography variant="body2">{c.body}</Typography>
                  </Box>
                </Stack>
              ))}
              {(comments?.items.length ?? 0) === 0 && (
                <Typography variant="body2" sx={{ color: "text.secondary" }}>No comments yet.</Typography>
              )}
              <TextField
                multiline
                minRows={2}
                placeholder="Add a comment"
                value={comment}
                onChange={(e) => { setComment(e.target.value); }}
                slotProps={{ htmlInput: { "aria-label": "Add a comment" } }}
              />
              <Button variant="contained" size="small" sx={{ alignSelf: "flex-end" }} disabled={comment.trim() === ""} onClick={() => void addComment()}>
                Comment
              </Button>
            </Stack>
          </Paper>

          {data?.chatId !== undefined && (
            <Button
              variant="outlined"
              component={RouterLink}
              to={paths.chat(data.chatId)}
              startIcon={<Icon icon="material-symbols:chat-bubble-outline-rounded" width={18} />}
            >
              Continue editing in chat
            </Button>
          )}
        </Stack>
      </Box>

      {publishOpen && (
        <PublishDialog
          open
          onClose={() => { setPublishOpen(false); }}
          onPublish={async (scope, allowRemix) => {
            try {
              const res = await publishArtifact(id, { scope, allowRemix });
              await refresh();
              enqueueSnackbar(scope === "private" ? "Artifact is private" : "Artifact published", { variant: "success" });
              return res;
            } catch {
              fail();
              return undefined;
            }
          }}
        />
      )}
      {shareOpen && (
        <ShareArtifactDialog
          open
          onClose={() => { setShareOpen(false); }}
          candidates={candidates?.items ?? []}
          onShare={async (invitees, permission) => {
            try {
              const res = await shareArtifact(id, { invitees, permission });
              await refresh();
              enqueueSnackbar(`Shared with ${String(invitees.length)}`, { variant: "success" });
              return res;
            } catch {
              fail();
              return undefined;
            }
          }}
        />
      )}
      <ConfirmDialog
        open={deleteOpen}
        title="Delete artifact?"
        body="This removes the artifact and all its versions. The chat it came from is not affected."
        confirmLabel="Delete"
        onClose={() => { setDeleteOpen(false); }}
        onConfirm={async () => {
          await deleteArtifact(id);
          void navigate(paths.artifacts());
          void refresh();
          enqueueSnackbar("Artifact deleted", { variant: "success" });
        }}
      />
    </Box>
  );
};

export default ArtifactDetailPage;
