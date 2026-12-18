import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router";
import useSWR from "swr";
import Box from "@mui/material/Box";
import Dialog from "@mui/material/Dialog";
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
      slotProps={{
        backdrop: { sx: { bgcolor: "var(--scrim)" } },
        container: { sx: { alignItems: "flex-start", pt: "9vh", px: 2, pb: 2 } },
        paper: {
          "aria-label": "Search",
          sx: { width: 640, maxWidth: "100%", m: 0, borderRadius: "16px", bgcolor: "var(--color-surface)", backgroundImage: "none", boxShadow: "var(--shadow-4)", overflow: "hidden" },
        },
      }}
    >
      <Box sx={{ display: "flex", alignItems: "center", gap: "10px", p: "14px 18px", borderBottom: "1px solid var(--color-line)" }}>
        <Icon icon="material-symbols:search-rounded" width={20} />
        <Box
          component="input"
          autoFocus
          autoComplete="off"
          placeholder="Search chats, projects, artifacts or type a command"
          value={q}
          onChange={(e: React.ChangeEvent<HTMLInputElement>) => {
            setQ(e.target.value);
            setSel(0);
          }}
          onKeyDown={onKeyDown}
          aria-label="Search"
          role="combobox"
          aria-expanded
          aria-controls="cmd-list"
          sx={{ flex: 1, border: 0, outline: "none", bgcolor: "transparent", font: "inherit", fontSize: 16, color: "var(--color-text)" }}
        />
        <Box component="kbd" sx={{ fontFamily: "inherit", fontSize: 11.5, px: "6px", py: "1px", borderRadius: "5px", border: "1px solid var(--color-line2)", bgcolor: "var(--color-bg)", color: "var(--color-text2)" }}>
          Esc
        </Box>
      </Box>
      <Box id="cmd-list" ref={listRef} role="listbox" sx={{ maxHeight: "56vh", overflowY: "auto", p: "6px" }}>
        {entries.length === 0 && (
          <Typography sx={{ fontSize: 13, color: "var(--color-text2)", p: "16px 10px" }}>
            No matches. Press Enter to start a new chat.
          </Typography>
        )}
        {entries.map((e, i) => {
          const header = e.group !== lastGroup;
          lastGroup = e.group;
          return (
            <Box key={`${e.group}|${e.title}|${String(i)}`}>
              {header && (
                <Typography sx={{ p: "6px 10px 2px", fontSize: 11, fontWeight: 600, color: "var(--color-text3)", textTransform: "uppercase", letterSpacing: "0.06em" }}>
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
                  gap: "10px",
                  p: "8px 10px",
                  borderRadius: "8px",
                  cursor: "pointer",
                  bgcolor: i === sel ? "var(--color-bg2)" : "transparent",
                  color: "var(--color-text)",
                }}
              >
                <Icon icon={e.icon} width={16} />
                <Box sx={{ minWidth: 0, flex: 1, fontSize: 14, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                  {e.title}
                  {e.subtitle !== undefined && (
                    <Box component="span" sx={{ color: "var(--color-text3)", fontSize: 12 }}>
                      {" "}
                      · {e.subtitle}
                    </Box>
                  )}
                </Box>
                {i === sel && <Icon icon="material-symbols:chevron-right-rounded" width={14} />}
              </Box>
            </Box>
          );
        })}
      </Box>
    </Dialog>
  );
};

export default CommandPalette;
