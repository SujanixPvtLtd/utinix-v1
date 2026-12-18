import { Icon } from "@iconify/react";
import { Box, Chip, IconButton, Stack } from "@mui/material";
import { useEffect, useRef, useState, type ChangeEvent, type KeyboardEvent} from "react";
import useSWR from "swr";
import { useChat } from "providers/ChatProvider";
import { useSettings } from "providers/SettingsProvider";
import type { Capabilities, Connector } from "services/api/types";
import StrokeIcon from "components/common/StrokeIcon";
import AssistantPicker from "./AssistantPicker";
import Cb from "./Cb";
import AttachMenu from "./AttachMenu";
import ModelDropdown from "./ModelDropdown";
import PromptsPalette from "./PromptsPalette";
import ToolsMenu from "./ToolsMenu";

interface Props {
  placeholder?: string;
  /** Visible text rows (the home composer shows three). */
  rows?: number;
  onSend?: (text: string) => void;
}

let connectorsSeeded = false;
/** Connectors switched on by default (Billing DB, SharePoint and the OCR service). */
const DEFAULT_CONNECTORS = ["db", "sp", "ocr"];
const MIN_HEIGHT = 52;
const MAX_HEIGHT = 260;

const Composer = ({ placeholder = "Ask Utinix", rows = 2, onSend }: Props): JSX.Element => {
  const { config } = useSettings();
  const chat = useChat();
  const [text, setText] = useState("");
  const [attachAnchor, setAttachAnchor] = useState<HTMLElement | null>(null);
  const [toolsAnchor, setToolsAnchor] = useState<HTMLElement | null>(null);
  const [promptsAnchor, setPromptsAnchor] = useState<HTMLElement | null>(null);
  const ta = useRef<HTMLTextAreaElement | null>(null);
  const minHeight = rows >= 3 ? rows * 24 + 8 : MIN_HEIGHT;
  const { data: caps } = useSWR<Capabilities>("/me/capabilities");
  const { data: connsRaw } = useSWR<Connector[] | { items: Connector[] }>("/connectors");

  // New chats start with the default connectors switched on, as in the reference. Seeded once
  // per session so a user who switches them all off is not overridden.
  useEffect(() => {
    if (connectorsSeeded || connsRaw === undefined) return;
    connectorsSeeded = true;
    const conns = Array.isArray(connsRaw) ? connsRaw : connsRaw.items;
    conns.filter((c) => c.status === "connected" && DEFAULT_CONNECTORS.includes(c.id)).forEach((c) => { chat.toggleConnector(c.id); });
    // eslint-disable-next-line react-hooks/exhaustive-deps -- seed once when the list first loads
  }, [connsRaw]);

  const autoGrow = (el: HTMLTextAreaElement): void => {
    el.style.height = "auto";
    const next = Math.max(minHeight, Math.min(MAX_HEIGHT, el.scrollHeight));
    el.style.height = `${String(next)}px`;
  };

  const handleChange = (e: ChangeEvent<HTMLTextAreaElement>): void => {
    setText(e.target.value);
    autoGrow(e.target);
    if (e.target.value === "/" && ta.current) {
      setPromptsAnchor(ta.current);
    }
  };

  const doSend = (): void => {
    const t = text.trim();
    if (!t || chat.isStreaming) return;
    setText("");
    if (ta.current) ta.current.style.height = `${String(minHeight)}px`;
    if (onSend) onSend(t);
    else chat.sendMessage(t);
  };

  const handleKey = (e: KeyboardEvent<HTMLTextAreaElement>): void => {
    if (e.key === "Enter" && !e.shiftKey && config.enterToSend) {
      e.preventDefault();
      doSend();
    }
  };

  return (
    <Box
      sx={{
        background: "var(--color-surface)",
        border: "1px solid var(--color-line)",
        borderRadius: "20px",
        boxShadow: "2px 9px 11px rgba(0,0,0,.04), 1px 3.9px 5.8px rgba(0,0,0,.04), 0 1.4px 2.9px rgba(0,0,0,.03)",
        p: "14px 14px 10px",
      }}
    >
      {chat.attachments.length > 0 ? (
        <Stack direction="row" spacing={1} useFlexGap sx={{ flexWrap: "wrap", pb: 1 }}>
          {chat.attachments.map((f) => (
            <Chip
              key={f.fileId}
              size="small"
              icon={<Icon icon="material-symbols:attach-file-rounded" width={14} />}
              label={f.name}
              onDelete={() => { chat.removeAttachment(f.fileId); }}
              sx={{ maxWidth: 260 }}
            />
          ))}
        </Stack>
      ) : null}

      <textarea
        ref={ta}
        value={text}
        placeholder={placeholder}
        onChange={handleChange}
        onKeyDown={handleKey}
        aria-label="Message composer"
        style={{
          width: "100%",
          border: 0,
          resize: "none",
          outline: "none",
          background: "transparent",
          fontSize: 16,
          lineHeight: 1.5,
          minHeight,
          maxHeight: MAX_HEIGHT,
          padding: "4px 6px",
          fontFamily: "inherit",
          color: "var(--color-text)",
        }}
      />

      <Box sx={{ display: "flex", alignItems: "center", gap: "6px", flexWrap: "wrap", mt: "6px" }}>
        <Cb square aria-label="Attach files" aria-haspopup="menu" onClick={(e) => { setAttachAnchor(e.currentTarget); }}>
          <StrokeIcon name="clip" />
        </Cb>
        <Cb square aria-label="Tools and connectors" aria-haspopup="menu" onClick={(e) => { setToolsAnchor(e.currentTarget); }}>
          <StrokeIcon name="sliders" />
        </Cb>
        <AssistantPicker />
        <Cb on={chat.research} aria-pressed={chat.research} onClick={() => { chat.toggleResearch(); }}>
          <StrokeIcon name="sparkle" />
          Research
        </Cb>
        <Cb sx={{ display: { xs: "none", sm: "inline-flex" } }} aria-haspopup="menu" onClick={(e) => { setToolsAnchor(e.currentTarget); }}>
          <StrokeIcon name="db" />
          {chat.connectors.length} {chat.connectors.length === 1 ? "connector" : "connectors"}
        </Cb>
        <Box sx={{ flex: 1 }} />
        <ModelDropdown />
        {caps?.voice === true ? (
          <Cb square quiet aria-label="Dictate">
            <StrokeIcon name="mic" />
          </Cb>
        ) : null}
        <IconButton
          onClick={chat.isStreaming ? chat.stopMessage : doSend}
          disabled={!chat.isStreaming && text.trim().length === 0}
          aria-label={chat.isStreaming ? "Stop generating" : "Send"}
          sx={{
            width: 40,
            height: 40,
            borderRadius: "12px",
            background: "var(--color-primary)",
            color: "var(--color-on-primary)",
            "&:hover": { background: "var(--color-primary-d)" },
            "&.Mui-disabled": { background: "var(--color-line2)", color: "var(--color-on-primary)" },
          }}
        >
          <StrokeIcon name={chat.isStreaming ? "stop" : "send"} />
        </IconButton>
      </Box>

      <AttachMenu
        anchor={attachAnchor}
        open={Boolean(attachAnchor)}
        onClose={() => { setAttachAnchor(null); }}
        onFiles={(files) => { chat.attachLocalFiles(files); }}
      />
      <ToolsMenu anchor={toolsAnchor} open={Boolean(toolsAnchor)} onClose={() => { setToolsAnchor(null); }} />
      <PromptsPalette
        anchor={promptsAnchor}
        open={Boolean(promptsAnchor)}
        onClose={() => { setPromptsAnchor(null); }}
        onInsert={(body) => {
          setText((prev) => (prev === "/" ? body : prev + body));
          if (ta.current) autoGrow(ta.current);
        }}
      />
    </Box>
  );
};

export default Composer;
