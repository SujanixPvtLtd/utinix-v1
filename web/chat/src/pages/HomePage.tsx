import { Icon } from "@iconify/react";
import { Alert, Box, Button, Chip, Stack, Typography } from "@mui/material";
import { useNavigate } from "react-router";
import useSWR from "swr";
import Composer from "components/sections/chat/Composer";
import SourceDrawer from "components/sections/chat/SourceDrawer";
import FeedbackModal from "components/sections/chat/FeedbackModal";
import { useAuth } from "providers/AuthProvider";
import { useChat } from "providers/ChatProvider";
import { paths } from "routes/paths";
import type { Banner, Suggestions } from "services/api/types";

const greet = (): string => {
  const h = new Date().getHours();
  if (h < 5) return "Up late";
  if (h < 12) return "Good morning";
  if (h < 18) return "Good afternoon";
  return "Good evening";
};

const HomePage = (): JSX.Element => {
  const { user, activeWorkspaceId } = useAuth();
  const { openSourceId, closeSource, startNewChat } = useChat();
  const navigate = useNavigate();
  const { data: suggestions } = useSWR<Suggestions>(
    activeWorkspaceId ? `/workspaces/${activeWorkspaceId}/suggestions` : null,
  );
  const { data: banners } = useSWR<Banner[]>(
    activeWorkspaceId ? `/workspaces/${activeWorkspaceId}/banners` : null,
  );

  const handleSend = async (text: string): Promise<void> => {
    const newChatId = await startNewChat(text);
    if (newChatId) navigate(paths.chat(newChatId));
  };

  const first = (user?.name ?? "there").split(" ")[0];

  return (
    <Box sx={{ maxWidth: 820, mx: "auto", px: 3, py: 6, display: "flex", flexDirection: "column", gap: 3 }}>
      {(banners ?? []).map((b) => (
        <Alert
          key={b.id}
          severity={b.tone === "err" ? "error" : b.tone === "warn" ? "warning" : b.tone === "success" ? "success" : "info"}
          action={
            b.actionHref && b.actionLabel ? (
              <Button size="small" href={b.actionHref}>
                {b.actionLabel}
              </Button>
            ) : null
          }
        >
          {b.text}
        </Alert>
      ))}

      <Stack spacing={1} sx={{ textAlign: "center", mt: 3 }}>
        <Typography variant="h4" sx={{ fontWeight: 700 }}>
          {greet()}, {first}
        </Typography>
        <Typography variant="body1" color="text.secondary">
          What would you like to work on?
        </Typography>
      </Stack>

      <Composer placeholder="Ask Utinix anything, or start with a suggestion below" onSend={(t) => void handleSend(t)} />

      {suggestions?.starters.length ? (
        <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap justifyContent="center">
          {suggestions.starters.slice(0, 5).map((s, i) => (
            <Chip
              key={i}
              clickable
              icon={s.icon ? <Icon icon={s.icon} width={16} /> : undefined}
              label={s.text}
              onClick={() => void handleSend(s.text)}
              sx={{ borderRadius: 999, background: "var(--color-bg2)", "&:hover": { background: "var(--color-bg3)" } }}
            />
          ))}
        </Stack>
      ) : null}

      {(suggestions?.recentProjects ?? []).length > 0 ? (
        <Stack spacing={1.25}>
          <Typography variant="body2" sx={{ fontWeight: 700 }}>
            Continue in your projects
          </Typography>
          <Box sx={{ display: "grid", gap: 1.5, gridTemplateColumns: "repeat(auto-fit, minmax(240px, 1fr))" }}>
            {(suggestions?.recentProjects ?? []).slice(0, 3).map((p) => (
              <Button
                key={p.id}
                onClick={() => navigate(paths.project(p.id))}
                sx={{
                  justifyContent: "flex-start",
                  textAlign: "left",
                  textTransform: "none",
                  p: 2,
                  borderRadius: 2,
                  background: "var(--color-bg2)",
                  "&:hover": { background: "var(--color-bg3)" },
                }}
              >
                <Stack>
                  <Typography variant="body2" sx={{ fontWeight: 700 }}>
                    {p.name}
                  </Typography>
                  <Typography variant="caption" color="text.secondary" sx={{ whiteSpace: "normal" }}>
                    {p.desc}
                  </Typography>
                </Stack>
              </Button>
            ))}
          </Box>
        </Stack>
      ) : null}

      {(suggestions?.recentArtifacts ?? []).length > 0 ? (
        <Stack spacing={1.25}>
          <Typography variant="body2" sx={{ fontWeight: 700 }}>
            Recent artifacts
          </Typography>
          <Box sx={{ display: "grid", gap: 1.5, gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))" }}>
            {(suggestions?.recentArtifacts ?? []).slice(0, 4).map((a) => (
              <Button
                key={a.id}
                onClick={() => navigate(paths.artifact(a.id))}
                sx={{
                  justifyContent: "flex-start",
                  textAlign: "left",
                  textTransform: "none",
                  p: 1.5,
                  borderRadius: 2,
                  border: "1px solid var(--color-line)",
                }}
              >
                <Stack>
                  <Typography variant="caption" color="text.secondary">
                    {a.type}
                  </Typography>
                  <Typography variant="body2" sx={{ fontWeight: 600 }}>
                    {a.title}
                  </Typography>
                </Stack>
              </Button>
            ))}
          </Box>
        </Stack>
      ) : null}

      <SourceDrawer openId={openSourceId} onClose={closeSource} />
      <FeedbackModal />
    </Box>
  );
};

export default HomePage;
