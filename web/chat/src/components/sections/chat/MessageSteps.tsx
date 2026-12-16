import { Icon } from "@iconify/react";
import { Box, CircularProgress, Collapse, Stack, Typography } from "@mui/material";
import { useState } from "react";
import type { Message } from "components/blocks/types";

interface Props {
  message: Message;
  defaultOpen?: boolean;
}

function iconFor(tool: string): string {
  if (tool.includes("db")) return "material-symbols:database-outline-rounded";
  if (tool.includes("file")) return "material-symbols:description-outline-rounded";
  if (tool.includes("search") || tool.includes("globe")) return "material-symbols:search-rounded";
  return "material-symbols:extension-outline-rounded";
}

const MessageSteps = ({ message, defaultOpen }: Props): JSX.Element | null => {
  const streaming = message.streaming === true;
  const [openState, setOpen] = useState<boolean | null>(defaultOpen ?? null);
  const tools = message.toolCalls ?? [];
  const thinking = message.thinkingSummary ?? "";
  if (!thinking && tools.length === 0 && !streaming) return null;
  const open = openState ?? streaming;
  const busyTool = tools.find((t) => t.status === undefined);
  const waiting = streaming && !message.text;
  const label = waiting
    ? busyTool
      ? busyTool.label
      : thinking
        ? "Thinking…"
        : "Working…"
    : `${thinking ? "Thought briefly" : "Worked"}${tools.length > 0 ? ` · used ${String(tools.length)} tool${tools.length > 1 ? "s" : ""}` : ""}`;
  return (
    <Box sx={{ border: "1px solid var(--color-line)", borderRadius: 2, background: "var(--color-surface)" }}>
      <button
        type="button"
        onClick={() => {
          setOpen(!open);
        }}
        style={{
          width: "100%",
          display: "flex",
          alignItems: "center",
          gap: 8,
          padding: "10px 14px",
          border: 0,
          background: "transparent",
          color: "var(--color-text2)",
          fontSize: 13,
          textAlign: "left",
          cursor: "pointer",
        }}
        aria-expanded={open}
      >
        {waiting ? (
          <CircularProgress size={14} thickness={5} />
        ) : (
          <Icon icon="material-symbols:lightbulb-outline-rounded" width={16} />
        )}
        <span style={{ flex: 1 }}>{label}</span>
        <Icon icon={open ? "material-symbols:expand-less-rounded" : "material-symbols:expand-more-rounded"} width={18} />
      </button>
      <Collapse in={open} unmountOnExit>
        <Stack spacing={1} sx={{ px: 1.75, py: 1.25, borderTop: "1px solid var(--color-line)", fontSize: 13 }}>
          {thinking ? (
            <Typography variant="body2" sx={{ color: "var(--color-text2)", fontStyle: "italic", whiteSpace: "pre-wrap" }}>
              {thinking}
            </Typography>
          ) : null}
          {tools.map((t) => (
            <Stack key={t.callId} direction="row" spacing={1} sx={{ alignItems: "center" }}>
              <Box
                sx={{
                  width: 22,
                  height: 22,
                  borderRadius: 1,
                  background: "var(--color-bg2)",
                  color: "var(--color-text2)",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                <Icon icon={iconFor(t.tool)} width={14} />
              </Box>
              <Typography variant="body2" sx={{ flex: 1 }}>
                {t.label}
                {t.status === "denied" ? " · denied" : t.status === "failed" ? " · failed" : ""}
              </Typography>
              {t.status === undefined ? <CircularProgress size={12} thickness={5} /> : null}
            </Stack>
          ))}
        </Stack>
      </Collapse>
    </Box>
  );
};

export default MessageSteps;
