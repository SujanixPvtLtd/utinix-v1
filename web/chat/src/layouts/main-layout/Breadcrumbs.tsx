import { Link, useLocation } from "react-router";
import Box from "@mui/material/Box";
import Typography from "@mui/material/Typography";
import { Icon } from "@iconify/react";
import { sitemapForPathname } from "routes/sitemap";

const SETTINGS_LABELS: Record<string, string> = {
  profile: "Profile",
  usage: "My usage",
  prompts: "Saved prompts",
  appearance: "Appearance",
  memory: "Memory",
  styles: "Styles",
  capabilities: "Capabilities",
  notifications: "Notifications",
  desktop: "Desktop app",
  privacy: "Privacy & data",
};

interface Crumb {
  label: string;
  to?: string;
}

const crumbsFor = (pathname: string): Crumb[] => {
  if (pathname === "/") return [{ label: "New chat" }];
  if (pathname === "/chats/archived") return [{ label: "Chats", to: "/chats" }, { label: "Archived" }];
  const settings = /^\/settings\/([^/]+)/.exec(pathname);
  if (settings) {
    const key = settings[1] ?? "profile";
    return [{ label: "Settings", to: "/settings/profile" }, { label: SETTINGS_LABELS[key] ?? key }];
  }
  const section = sitemapForPathname(pathname);
  return [{ label: section?.name ?? "Page not found" }];
};

const Breadcrumbs = (): React.ReactElement => {
  const { pathname } = useLocation();
  const crumbs = crumbsFor(pathname);
  return (
    <Box component="nav" aria-label="Breadcrumb" sx={{ display: "flex", alignItems: "center", gap: 1, minWidth: 0, fontSize: 15 }}>
      {crumbs.map((c, i) => (
        <Box key={c.label} sx={{ display: "flex", alignItems: "center", gap: 1, minWidth: 0 }}>
          {i > 0 && <Icon icon="material-symbols:chevron-right-rounded" width={16} color="var(--color-mute)" />}
          {c.to !== undefined ? (
            <Box component={Link} to={c.to} sx={{ color: "var(--color-text2)", textDecoration: "none", whiteSpace: "nowrap", "&:hover": { color: "var(--color-text)" } }}>
              {c.label}
            </Box>
          ) : (
            <Typography component="span" sx={{ fontWeight: 600, fontSize: 15, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
              {c.label}
            </Typography>
          )}
        </Box>
      ))}
    </Box>
  );
};

export default Breadcrumbs;
