import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router";
import useSWR from "swr";
import Box from "@mui/material/Box";
import Dialog from "@mui/material/Dialog";
import InputAdornment from "@mui/material/InputAdornment";
import TextField from "@mui/material/TextField";
import Typography from "@mui/material/Typography";
import { Icon } from "@iconify/react";
import { useDebouncedValue } from "hooks/useDebouncedValue";
import { useSettings } from "providers/SettingsProvider";
import { railItems } from "routes/sitemap";
import type { ChatPage, SearchHit } from "services/api/types";

interface Entry {
  group: string;
  title: string;
  subtitle?: string | undefined;
  icon: string;
  run: () => void;
}

const HIT_GROUP: Record<SearchHit["type"], [string, string]> = {
  chat: ["Chats", "material-symbols:chat-bubble-outline-rounded"],
  project: ["Projects", "material-symbols:folder-open-outline-rounded"],
  artifact: ["Artifacts", "material-symbols:layers-outline-rounded"],
  connector: ["Connectors", "material-symbols:power-outline-rounded"],
  assistant: ["Assistants", "material-symbols:grid-view-outline-rounded"],
  agent: ["Agents", "material-symbols:smart-toy-outline-rounded"],
  knowledge: ["Knowledge", "material-symbols:menu-book-outline-rounded"],
};

const CommandPalette = ({ open, onClose }: { open: boolean; onClose: () => void }): JSX.Element => {
  const [q, setQ] = useState("");
  const [sel, setSel] = useState(0);
  const nav = useNavigate();
  const { settings, update } = useSettings();
  const listRef = useRef<HTMLDivElement | null>(null);
  const term = useDebouncedValue(q.trim(), 150);

  const close = useCallback((): void => {
    setQ("");
    setSel(0);
    onClose();
  }, [onClose]);

  const { data: hits } = useSWR<{ q: string; hits: SearchHit[] }>(
    open && term !== "" ? `/search?q=${encodeURIComponent(term)}` : null,
  );
  const { data: recent } = useSWR<ChatPage>(open ? "/chats?tab=active" : null);

  const entries = useMemo<Entry[]>(() => {
    const go = (to: string) => (): void => {
      close();
      void nav(to);
    };
    const actions: Entry[] = [
      { group: "Actions", title: "New chat", icon: "material-symbols:add-rounded", run: go("/") },
      { group: "Actions", title: "Settings", icon: "material-symbols:settings-outline-rounded", run: go("/settings/profile") },
      {
        group: "Actions",
        title: "Toggle dark mode",
        icon: "material-symbols:dark-mode-outline-rounded",
        run: () => {
          close();
          update({ themePreset: settings.themePreset === "dark" ? "light" : "dark" });
        },
      },
    ];
    const pages: Entry[] = railItems
      .filter((i) => i.key !== "new")
      .map((i) => ({ group: "Go to", title: i.label, icon: i.icon, run: go(i.path) }));
    const needle = term.toLowerCase();
    const matches = (e: Entry): boolean => needle === "" || e.title.toLowerCase().includes(needle);
    const local = [...actions, ...pages].filter(matches);
    if (needle === "") {
      const chats: Entry[] = (recent?.items ?? []).slice(0, 5).map((c) => ({
        group: "Recent chats",
        title: c.title,
        subtitle: c.previewText,
        icon: "material-symbols:chat-bubble-outline-rounded",
        run: go(`/chat/${c.id}`),
      }));
      return [...local, ...chats];
    }
    const remote: Entry[] = (hits?.hits ?? []).map((h) => {
      const [group, icon] = HIT_GROUP[h.type];
      return { group, title: h.title, subtitle: h.snippet, icon, run: go(h.href ?? "/") };
    });
    return [...local, ...remote];
  }, [term, hits, recent, nav, close, settings.themePreset, update]);

  useEffect(() => {
    listRef.current?.querySelector<HTMLElement>('[aria-selected="true"]')?.scrollIntoView({ block: "nearest" });
  }, [sel]);

  const onKeyDown = (e: React.KeyboardEvent): void => {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setSel((s) => Math.min(s + 1, Math.max(entries.length - 1, 0)));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setSel((s) => Math.max(s - 1, 0));
    } else if (e.key === "Enter") {
      e.preventDefault();
      const hit = entries[sel];
      if (hit) hit.run();
      else if (q.trim() !== "") {
        close();
        void nav("/");
      }
    }
  };

  let lastGroup = "";
  return (
    <Dialog
      open={open}
      onClose={close}
      fullWidth
      maxWidth="sm"
      slotProps={{ paper: { sx: { alignSelf: "flex-start", mt: "12vh", borderRadius: 3 } } }}
      aria-label="Search"
    >
      <TextField
        variant="outlined"
        autoFocus
        placeholder="Search chats, projects, artifacts or type a command"
        value={q}
        onChange={(e) => {
          setQ(e.target.value);
          setSel(0);
        }}
        onKeyDown={onKeyDown}
        slotProps={{
          htmlInput: { "aria-label": "Search", role: "combobox", "aria-expanded": true, "aria-controls": "cmd-list" },
          input: {
            startAdornment: (
              <InputAdornment position="start">
                <Icon icon="material-symbols:search-rounded" width={20} />
              </InputAdornment>
            ),
            endAdornment: (
              <InputAdornment position="end">
                <Box component="kbd" sx={{ fontFamily: "ui-monospace, monospace", fontSize: 11, px: 0.75, borderRadius: 1, border: "1px solid var(--color-line2)" }}>
                  Esc
                </Box>
              </InputAdornment>
            ),
          },
        }}
        sx={{ p: 2, pb: 1 }}
      />
      <Box id="cmd-list" ref={listRef} role="listbox" sx={{ maxHeight: 400, overflowY: "auto", pb: 1 }}>
        {entries.length === 0 && (
          <Typography variant="body2" sx={{ color: "text.secondary", px: 3, py: 2 }}>
            No matches. Press Enter to start a new chat.
          </Typography>
        )}
        {entries.map((e, i) => {
          const header = e.group !== lastGroup;
          lastGroup = e.group;
          return (
            <Box key={`${e.group}|${e.title}|${String(i)}`}>
              {header && (
                <Typography sx={{ px: 3, pt: 1, pb: 0.5, fontSize: 11.5, fontWeight: 600, color: "var(--color-text3)", textTransform: "uppercase", letterSpacing: "0.06em" }}>
                  {e.group}
                </Typography>
              )}
              <Box
                role="option"
                aria-selected={i === sel}
                onClick={e.run}
                onMouseMove={() => {
                  setSel(i);
                }}
                sx={{
                  display: "flex",
                  alignItems: "center",
                  gap: 1.5,
                  mx: 1,
                  px: 2,
                  py: 1,
                  borderRadius: 2,
                  cursor: "pointer",
                  bgcolor: i === sel ? "var(--color-primary-l)" : "transparent",
                  color: i === sel ? "var(--color-primary-t)" : "var(--color-text)",
                }}
              >
                <Icon icon={e.icon} width={18} />
                <Box sx={{ minWidth: 0, flex: 1, fontSize: 14, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                  {e.title}
                  {e.subtitle !== undefined && (
                    <Box component="span" sx={{ color: "var(--color-text3)", fontSize: 12 }}>
                      {" "}
                      · {e.subtitle}
                    </Box>
                  )}
                </Box>
              </Box>
            </Box>
          );
        })}
      </Box>
    </Dialog>
  );
};

export default CommandPalette;
