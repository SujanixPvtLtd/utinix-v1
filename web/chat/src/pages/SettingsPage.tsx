import { useParams, Link as RouterLink } from "react-router";
import Box from "@mui/material/Box";
import Paper from "@mui/material/Paper";
import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";
import PageHeader from "components/common/PageHeader";
import SettingsProfile from "components/sections/settings/SettingsProfile";
import SettingsUsage from "components/sections/settings/SettingsUsage";
import SettingsPrompts from "components/sections/settings/SettingsPrompts";
import SettingsAppearance from "components/sections/settings/SettingsAppearance";
import SettingsMemory from "components/sections/settings/SettingsMemory";
import SettingsStyles from "components/sections/settings/SettingsStyles";
import SettingsCapabilities from "components/sections/settings/SettingsCapabilities";
import SettingsNotifications, {
  type NotificationChannel,
  type NotifPrefRow,
} from "components/sections/settings/SettingsNotifications";
import SettingsDesktop from "components/sections/settings/SettingsDesktop";
import SettingsPrivacy from "components/sections/settings/SettingsPrivacy";

const sections = [
  { key: "profile", label: "Profile" },
  { key: "usage", label: "Usage" },
  { key: "prompts", label: "Saved prompts" },
  { key: "appearance", label: "Appearance" },
  { key: "memory", label: "Memory" },
  { key: "styles", label: "Styles" },
  { key: "capabilities", label: "Capabilities" },
  { key: "notifications", label: "Notifications" },
  { key: "desktop", label: "Desktop app" },
  { key: "privacy", label: "Privacy & data" },
];

const SettingsPage = (): JSX.Element => {
  const { section = "profile" } = useParams<{ section?: string }>();

  // Stub values; real app wires these via SWR to /me/* endpoints.
  const profileInitial = { nickname: "You", dept: "Billing Operations", lang: "en-IN", context: "" };
  const usage = {
    messages: { used: 128, limit: 500 },
    research: { used: 2, limit: 10 },
    files: { used: 18, limit: 200 },
    topAssistant: "Billing rules",
  };
  const appearanceInitial = {
    theme: "light" as const,
    fontFamily: "Noto Sans",
    fontSize: 15,
    enterToSend: true,
    showThinking: false,
  };
  const capRows = [
    { key: "websearch", label: "Public web search", enabled: false, source: "Turned off by your administrator" },
    { key: "research", label: "Deep research mode", enabled: true },
    { key: "memory", label: "Personal memory", enabled: true },
  ];
  const notifRows: NotifPrefRow[] = [
    { event: "task.wait", label: "Task is waiting for you", channels: { inApp: true, email: true, teams: false, sms: false } },
    { event: "run.wait", label: "Agent run is waiting", channels: { inApp: true, email: false, teams: true, sms: false } },
    { event: "scheduled.ran", label: "Scheduled task finished", channels: { inApp: true, email: false, teams: false, sms: false } },
  ];

  return (
    <Box sx={{ px: { xs: 2.5, md: 5 }, py: { xs: 3, md: 4 }, maxWidth: 1100, mx: "auto" }}>
      <PageHeader title="Settings" />
      <Box sx={{ display: "grid", gap: 3, gridTemplateColumns: { xs: "1fr", md: "240px 1fr" } }}>
        <Paper elevation={0} sx={{ p: 1, borderRadius: 3, bgcolor: "var(--color-bg2)" }}>
          <Stack>
            {sections.map((s) => (
              <Typography
                key={s.key}
                component={RouterLink}
                to={`/settings/${s.key}`}
                sx={{
                  display: "block",
                  textDecoration: "none",
                  color: section === s.key ? "var(--color-primary-t)" : "var(--color-text)",
                  bgcolor: section === s.key ? "var(--color-primary-l)" : "transparent",
                  fontWeight: section === s.key ? 600 : 400,
                  py: 1,
                  px: 1.5,
                  borderRadius: 1.5,
                  fontSize: 14,
                  "&:hover": { bgcolor: "var(--color-bg3)" },
                }}
              >
                {s.label}
              </Typography>
            ))}
          </Stack>
        </Paper>
        <Box>
          {section === "profile" && <SettingsProfile initial={profileInitial} onSave={async () => {}} />}
          {section === "usage" && <SettingsUsage usage={usage} onRequestHigher={() => undefined} />}
          {section === "prompts" && (
            <SettingsPrompts prompts={[]} onAdd={async () => {}} onDelete={async () => {}} />
          )}
          {section === "appearance" && <SettingsAppearance initial={appearanceInitial} onSave={async () => {}} />}
          {section === "memory" && (
            <SettingsMemory items={[]} onAdd={async () => {}} onDelete={async () => {}} onClearAll={async () => {}} />
          )}
          {section === "styles" && (
            <SettingsStyles
              styles={[
                { id: "normal", name: "Normal", builtin: true, defaultStyle: true, desc: "Balanced, clear." },
                { id: "concise", name: "Concise", builtin: true, desc: "Short sentences." },
                { id: "formal", name: "Formal circular", builtin: true, desc: "DISCOM circular tone." },
              ]}
              onAdd={async () => {}}
              onDelete={async () => {}}
              onSetDefault={async () => {}}
            />
          )}
          {section === "capabilities" && <SettingsCapabilities rows={capRows} />}
          {section === "notifications" && (
            <SettingsNotifications
              rows={notifRows}
              onToggle={(event, channel: NotificationChannel, on) => undefined}
            />
          )}
          {section === "desktop" && <SettingsDesktop />}
          {section === "privacy" && (
            <SettingsPrivacy archiveDays={90} onExport={async () => {}} onDeleteAllChats={async () => {}} />
          )}
        </Box>
      </Box>
    </Box>
  );
};

export default SettingsPage;
