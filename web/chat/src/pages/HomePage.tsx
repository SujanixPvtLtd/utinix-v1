import { Icon } from "@iconify/react";
import { Box, Button, IconButton, Stack, Typography } from "@mui/material";
import { useState, type ReactNode } from "react";
import { Link as RouterLink, useNavigate } from "react-router";
import useSWR from "swr";
import Composer from "components/sections/chat/Composer";
import ArtifactCard from "components/sections/artifacts/ArtifactCard";
import StrokeIcon from "components/common/StrokeIcon";
import ProjectCard from "components/sections/projects/ProjectCard";
import SourceDrawer from "components/sections/chat/SourceDrawer";
import FeedbackModal from "components/sections/chat/FeedbackModal";
import { useAuth } from "providers/AuthProvider";
import { useChat } from "providers/ChatProvider";
import { paths } from "routes/paths";
import type { Banner, Suggestions } from "services/api/types";

const greet = (): string => {
  const h = new Date().getHours();
  if (h < 12) return "Good morning";
  if (h < 17) return "Good afternoon";
  return "Good evening";
};

/** Pill link/button used for the starter prompts (36px, 18px radius). */
const Chip = ({
  children,
  icon,
  to,
  onClick,
}: {
  children: ReactNode;
  icon?: string | undefined;
  to?: string;
  onClick?: () => void;
}): JSX.Element => (
  <Box
    {...(to !== undefined ? { component: RouterLink, to } : { component: "button", type: "button", onClick })}
    sx={{
      display: "inline-flex",
      alignItems: "center",
      gap: "6px",
      height: 36,
      px: "14px",
      borderRadius: "18px",
      border: "1px solid var(--color-line)",
      bgcolor: "var(--color-bg)",
      color: "var(--color-text)",
      fontSize: 14,
      fontFamily: "inherit",
      whiteSpace: "nowrap",
      textDecoration: "none",
      cursor: "pointer",
      "&:hover": { bgcolor: "var(--color-bg2)" },
    }}
  >
    {icon !== undefined ? <StrokeIcon name={icon} /> : null}
    {children}
  </Box>
);

const SectionHead = ({ title, to, linkLabel }: { title: string; to: string; linkLabel: string }): JSX.Element => (
  <Stack direction="row" sx={{ alignItems: "center" }}>
    <Typography component="h2" sx={{ fontSize: 18, fontWeight: 700, flex: 1, lineHeight: 1.25 }}>
      {title}
    </Typography>
    <Typography component={RouterLink} to={to} sx={{ fontSize: 13, color: "var(--color-primary)", textDecoration: "none" }}>
      {linkLabel}
    </Typography>
  </Stack>
);

const HomePage = (): JSX.Element => {
  const { user, activeWorkspaceId } = useAuth();
  const { openSourceId, closeSource, startNewChat } = useChat();
  const navigate = useNavigate();
  const [dismissed, setDismissed] = useState<string[]>([]);
  const { data: suggestions } = useSWR<Suggestions>(
    activeWorkspaceId ? `/workspaces/${activeWorkspaceId}/suggestions` : null,
  );
  const { data: banners } = useSWR<Banner[]>(
    activeWorkspaceId ? `/workspaces/${activeWorkspaceId}/banners` : null,
  );

  const handleSend = async (text: string): Promise<void> => {
    const newChatId = await startNewChat(text);
    if (newChatId) void navigate(paths.chat(newChatId));
  };

  const first = (user?.name ?? "").split(" ")[0] ?? "";
  const live = (banners ?? []).filter((b) => !dismissed.includes(b.id));
  const notices = live.filter((b) => b.actionHref === undefined);
  const callouts = live.filter((b) => b.actionHref !== undefined);
  const today = new Date().toLocaleDateString("en-IN", { weekday: "long", day: "numeric", month: "long", year: "numeric" });

  return (
    <Box>
      {notices.map((b) => (
        <Stack
          key={b.id}
          role="status"
          direction="row"
          spacing={1.25}
          sx={{
            alignItems: "center",
            px: 3,
            py: 1.25,
            fontSize: 13.5,
            bgcolor: b.tone === "info" ? "var(--color-warn-l)" : "var(--color-info-l)",
            color: b.tone === "info" ? "var(--color-warn-t)" : "var(--color-info-t)",
          }}
        >
          <Icon icon="material-symbols:info-outline-rounded" width={18} />
          <Box sx={{ flex: 1 }}>
            {b.text.includes(":") ? (
              <>
                <b>{b.text.slice(0, b.text.indexOf(":"))}:</b>
                {b.text.slice(b.text.indexOf(":") + 1)}
              </>
            ) : (
              b.text
            )}
          </Box>
          <IconButton
            size="small"
            aria-label="Dismiss"
            sx={{ color: "inherit" }}
            onClick={() => {
              setDismissed((d) => [...d, b.id]);
            }}
          >
            <Icon icon="material-symbols:close-rounded" width={18} />
          </IconButton>
        </Stack>
      ))}

      <Box sx={{ maxWidth: 880, mx: "auto", px: { xs: 2.25, md: 5 }, pt: 7, pb: 7, display: "flex", flexDirection: "column", gap: 3 }}>
        <Box>
          <Typography sx={{ fontSize: 16, color: "var(--color-text2)" }}>{today}</Typography>
          <Typography component="h1" sx={{ fontSize: 40, fontWeight: 700, lineHeight: 1.25, mt: "4px" }}>
            {greet()}
            {first !== "" ? `, ${first}` : ""}
          </Typography>
        </Box>

        <Composer rows={3} placeholder="How can I help you today?" onSend={(t) => void handleSend(t)} />

        {suggestions?.starters.length ? (
          <Box sx={{ display: "flex", flexWrap: "wrap", gap: "10px" }}>
            {suggestions.starters.slice(0, 5).map((s) => (
              <Chip key={s.text} onClick={() => void handleSend(s.text)} icon={s.icon}>
                {s.label ?? s.text}
              </Chip>
            ))}
            <Chip to={paths.assistants()} icon="grid">
              Browse assistants
            </Chip>
          </Box>
        ) : null}

        <Box sx={{ height: 1, bgcolor: "var(--color-line)" }} />

        {(suggestions?.recentProjects ?? []).length > 0 ? (
          <Stack spacing="14px" component="section">
            <SectionHead title="Continue in your projects" to={paths.projects} linkLabel="All projects" />
            <Box sx={{ display: "grid", gap: 2, gridTemplateColumns: { xs: "minmax(0,1fr)", sm: "repeat(3, minmax(0,1fr))" } }}>
              {(suggestions?.recentProjects ?? []).slice(0, 3).map((p) => (
                <ProjectCard key={p.id} project={p} />
              ))}
            </Box>
          </Stack>
        ) : null}

        {(suggestions?.recentArtifacts ?? []).length > 0 ? (
          <Stack spacing="14px" component="section">
            <SectionHead title="Recent artifacts" to={paths.artifacts()} linkLabel="View all" />
            <Box sx={{ display: "grid", gap: 2, gridTemplateColumns: { xs: "minmax(0,1fr)", sm: "repeat(3, minmax(0,1fr))" } }}>
              {(suggestions?.recentArtifacts ?? []).slice(0, 3).map((a) => (
                <ArtifactCard key={a.id} a={a} />
              ))}
            </Box>
          </Stack>
        ) : null}

        {callouts.map((b) => {
          const cut = b.text.indexOf(". ");
          const title = cut > 0 ? b.text.slice(0, cut) : b.text;
          const rest = cut > 0 ? b.text.slice(cut + 2) : "";
          return (
            <Box
              key={b.id}
              sx={{ display: "flex", alignItems: "center", gap: "18px", flexWrap: "wrap", p: "20px 22px", borderRadius: "16px", bgcolor: "var(--color-secondary-l)" }}
            >
              <Box sx={{ width: 48, height: 48, borderRadius: "10px", bgcolor: "var(--color-surface)", color: "var(--color-secondary)", display: "flex", alignItems: "center", justifyContent: "center", flex: "none" }}>
                <StrokeIcon name="plug" size="l" />
              </Box>
              <Box sx={{ flex: "1 1 280px", color: "var(--color-secondary-t)" }}>
                <Box component="b" sx={{ fontSize: 17, display: "block" }}>
                  {title}
                </Box>
                {rest !== "" ? <Box sx={{ fontSize: 13 }}>{rest}</Box> : null}
              </Box>
              {b.actionHref && b.actionLabel ? (
                <Button component={RouterLink} to={b.actionHref} variant="contained" sx={{ height: 38, borderRadius: "8px", boxShadow: "none", fontWeight: 500 }}>
                  {b.actionLabel}
                </Button>
              ) : null}
            </Box>
          );
        })}

        <Typography sx={{ fontSize: 12, color: "var(--color-text3)", textAlign: "center" }}>
          Utinix AI runs on your organisation&apos;s private infrastructure. Responses can be wrong – check important figures.
        </Typography>
      </Box>

      <SourceDrawer openId={openSourceId} onClose={closeSource} />
      <FeedbackModal />
    </Box>
  );
};

export default HomePage;
