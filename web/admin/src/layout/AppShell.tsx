import Autocomplete from "@mui/material/Autocomplete";
import Badge from "@mui/material/Badge";
import Box from "@mui/material/Box";
import Drawer from "@mui/material/Drawer";
import IconButton from "@mui/material/IconButton";
import List from "@mui/material/List";
import ListItemButton from "@mui/material/ListItemButton";
import ListItemIcon from "@mui/material/ListItemIcon";
import ListItemText from "@mui/material/ListItemText";
import ListSubheader from "@mui/material/ListSubheader";
import TextField from "@mui/material/TextField";
import Tooltip from "@mui/material/Tooltip";
import Typography from "@mui/material/Typography";
import useMediaQuery from "@mui/material/useMediaQuery";
import { useTheme } from "@mui/material/styles";
import { useState, type ReactNode } from "react";
import { Link as RouterLink, useLocation, useNavigate } from "react-router";
import { Icon } from "../components/Icon";
import { detailSection, navSections, type NavSection } from "../config/navigation";
import { useColorMode } from "./colorMode";

// Signed-in identity comes from the verified session via Keystone (I-2). Nothing is shown here
// until Keystone serves it; no hard-coded user appears in a production build.
const RAIL = 72;
const PANEL = 248;

export const pageHref = (section: string, page: string) =>
  section === "overview" ? "/" : section === "assistants" && page === "library" ? "/assistants" : `/${section}/${page}`;

/** Which section and page the current path belongs to. */
export function locate(pathname: string): { section: string; page: string } {
  const [, a = "", b = ""] = pathname.split("/");
  if (!a) return { section: "overview", page: "overview" };
  if (a === "assistants") return { section: "assistants", page: b || "library" };
  const owner = detailSection[a];
  if (owner) return { section: owner, page: "" };
  return { section: a, page: b };
}

const searchItems = navSections.flatMap((s) =>
  s.key === "overview"
    ? [{ group: "Sections", label: "Overview", to: "/" }, { group: "Sections", label: "API catalogue", to: "/api-catalogue" }]
    : s.pages.map((p) => ({ group: s.label, label: p.label, to: pageHref(s.key, p.key) })),
);

function SectionPanel({ section, page, onNavigate }: { section: NavSection; page: string; onNavigate: () => void }) {
  const items = section.key === "overview"
    ? navSections.filter((s) => s.key !== "overview" && s.key !== "settings").map((s) => ({ key: s.key, icon: s.icon, label: s.label, to: pageHref(s.key, s.pages[0]?.key ?? ""), group: "" }))
    : section.pages.map((p) => ({ key: p.key, icon: p.icon, label: p.label, to: pageHref(section.key, p.key), group: p.group ?? "" }));
  return (
    <Box sx={{ p: 1.5 }}>
      <Typography variant="h2" sx={{ px: 1, pt: 1 }}>{section.key === "overview" ? "Utinix Admin" : section.label}</Typography>
      {section.layer ? <Typography variant="caption" color="text.secondary" sx={{ px: 1, display: "block", mb: 1 }}>{section.layer}</Typography> : <Box sx={{ mb: 1 }} />}
      <List dense disablePadding>
        {items.map((it, i) => {
          const header = it.group && it.group !== items[i - 1]?.group ? <ListSubheader disableSticky sx={{ bgcolor: "transparent", lineHeight: "32px", mt: 1 }}>{it.group}</ListSubheader> : null;
          const selected = section.key !== "overview" && it.key === page;
          return (
            <Box key={it.key}>
              {header}
              <ListItemButton
                component={RouterLink}
                to={it.to}
                selected={selected}
                onClick={onNavigate}
                aria-current={selected ? "page" : undefined}
                sx={{ borderRadius: 2, mb: 0.25, "&.Mui-selected": { bgcolor: "action.selected", fontWeight: 700 } }}
              >
                <ListItemIcon sx={{ minWidth: 32 }}><Icon name={it.icon} fontSize="small" /></ListItemIcon>
                <ListItemText primary={it.label} slotProps={{ primary: { sx: { fontSize: 14, fontWeight: selected ? 700 : 500 } } }} />
              </ListItemButton>
            </Box>
          );
        })}
      </List>
      <Box sx={{ mt: 2, p: 1.5, border: 1, borderColor: "divider", borderRadius: 2 }}>
        <Typography variant="body2" sx={{ fontWeight: 700, display: "flex", alignItems: "center", gap: 1 }}>
          <Box component="span" sx={{ width: 8, height: 8, borderRadius: "50%", bgcolor: "success.main" }} />All systems normal
        </Typography>
      </Box>
    </Box>
  );
}

export function AppShell({ children }: { children: ReactNode }) {
  const theme = useTheme();
  const mobile = useMediaQuery(theme.breakpoints.down("md"));
  const [open, setOpen] = useState(false);
  const { mode, toggle } = useColorMode();
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const { section: secKey, page } = locate(pathname);
  const section = navSections.find((s) => s.key === secKey) ?? navSections[0];
  const rail = navSections.filter((s) => s.key !== "settings");
  const settings = navSections.find((s) => s.key === "settings");

  const railLink = (s: NavSection) => {
    const on = s.key === secKey;
    return (
      <Tooltip key={s.key} title={s.label} placement="right">
        <IconButton
          component={RouterLink}
          to={pageHref(s.key, s.pages[0]?.key ?? "")}
          aria-label={s.label}
          aria-current={on ? "page" : undefined}
          onClick={() => { setOpen(false); }}
          sx={{ borderRadius: 3, width: 44, height: 44, color: on ? "primary.main" : "text.secondary", bgcolor: on ? "background.paper" : "transparent", boxShadow: on ? 1 : 0 }}
        >
          <Icon name={s.icon} />
        </IconButton>
      </Tooltip>
    );
  };

  const panel = section ? <SectionPanel section={section} page={page} onNavigate={() => { setOpen(false); }} /> : null;

  return (
    <Box sx={{ display: "flex", minHeight: "100vh", bgcolor: "background.default" }}>
      <Box
        component="nav"
        aria-label="Primary"
        sx={{ width: RAIL, flex: "none", bgcolor: mode === "dark" ? "#211E1E" : "#F3F1F1", display: { xs: "none", md: "flex" }, flexDirection: "column", alignItems: "center", gap: 0.75, py: 2, position: "sticky", top: 0, height: "100vh" }}
      >
        <Box component={RouterLink} to="/" aria-label="Utinix Admin home" sx={{ width: 40, height: 40, borderRadius: 3, bgcolor: "primary.main", color: "primary.contrastText", display: "grid", placeItems: "center", mb: 1.5 }}>
          <Icon name="u" />
        </Box>
        {rail.map(railLink)}
        <Box sx={{ flex: 1 }} />
        <Tooltip title="API catalogue" placement="right">
          <IconButton component={RouterLink} to="/api-catalogue" aria-label="API catalogue" sx={{ borderRadius: 3, width: 44, height: 44, color: pathname === "/api-catalogue" ? "primary.main" : "text.secondary" }}>
            <Icon name="code" />
          </IconButton>
        </Tooltip>
        {settings ? railLink(settings) : null}
      </Box>

      {mobile ? (
        <Drawer open={open} onClose={() => { setOpen(false); }} slotProps={{ paper: { sx: { width: PANEL + RAIL, display: "flex", flexDirection: "row" } } }}>
          <Box sx={{ width: RAIL, display: "flex", flexDirection: "column", alignItems: "center", gap: 0.75, py: 2, bgcolor: mode === "dark" ? "#211E1E" : "#F3F1F1", overflowY: "auto" }}>
            {navSections.map(railLink)}
          </Box>
          <Box sx={{ flex: 1, overflowY: "auto" }}>{panel}</Box>
        </Drawer>
      ) : (
        <Box component="aside" aria-label="Section navigation" sx={{ width: PANEL, flex: "none", borderRight: 1, borderColor: "divider", position: "sticky", top: 0, height: "100vh", overflowY: "auto", bgcolor: "background.default" }}>
          {panel}
        </Box>
      )}

      <Box sx={{ flex: 1, minWidth: 0, display: "flex", flexDirection: "column" }}>
        <Box component="header" sx={{ position: "sticky", top: 0, zIndex: 10, display: "flex", alignItems: "center", gap: 1.5, px: { xs: 1.5, md: 3 }, py: 1.25, bgcolor: "background.default", borderBottom: 1, borderColor: "divider" }}>
          {mobile ? <IconButton aria-label="Open menu" onClick={() => { setOpen(true); }}><Icon name="menu" /></IconButton> : null}
          <Autocomplete
            size="small"
            options={searchItems}
            groupBy={(o) => o.group}
            getOptionLabel={(o) => o.label}
            onChange={(_, v) => { if (v) void navigate(v.to); }}
            sx={{ flex: 1, maxWidth: 420 }}
            renderInput={(params) => <TextField {...params} placeholder="Search the console…" slotProps={{ ...params.slotProps, htmlInput: { ...params.slotProps.htmlInput, "aria-label": "Search the console" } }} />}
          />
          <Box sx={{ flex: 1 }} />
          <Tooltip title={mode === "dark" ? "Light mode" : "Dark mode"}>
            <IconButton aria-label="Toggle dark mode" onClick={toggle}><Icon name={mode === "dark" ? "sun" : "moon"} fontSize="small" /></IconButton>
          </Tooltip>
          <IconButton aria-label="Open alerts" component={RouterLink} to="/monitoring/alerts">
            <Badge color="primary" variant="dot"><Icon name="bell" fontSize="small" /></Badge>
          </IconButton>
        </Box>
        <Box component="main" id="content" tabIndex={-1} sx={{ flex: 1, p: { xs: 2, md: 3.5 }, maxWidth: 1440, width: "100%", mx: "auto", outline: "none" }}>
          {children}
        </Box>
      </Box>
    </Box>
  );
}
