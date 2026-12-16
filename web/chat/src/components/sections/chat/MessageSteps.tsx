import { Icon } from "@iconify/react";
import { Box, Collapse, Stack, Typography } from "@mui/material";
import { useState } from "react";
import type { Message } from "components/blocks/types";

interface Props {
  message: Message;
  defaultOpen?: boolean;
}

const MessageSteps = ({ message, defaultOpen = false }: Props): JSX.Element | null => {
  const [open, setOpen] = useState(defaultOpen);
  if (!message.thinking && (message.tools ?? []).length === 0) return null;
  return (
    <Box sx={{ border: "1px solid var(--color-line)", borderRadius: 2, background: "var(--color-surface)" }}>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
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
        <Icon icon="material-symbols:bolt-outline-rounded" width={16} />
        <span>{open ? "Hide steps" : "Show steps"}</span>
        <span style={{ marginLeft: "auto" }}>
          <Icon icon={open ? "material-symbols:expand-less-rounded" : "material-symbols:expand-more-rounded"} width={18} />
        </span>
      </button>
      <Collapse in={open}>
        <Stack spacing={1} sx={{ px: 1.75, py: 1, borderTop: "1px solid var(--color-line)", fontSize: 13 }}>
          {message.thinking ? (
            <Typography
              variant="body2"
              sx={{ color: "var(--color-text2)", fontStyle: "italic", whiteSpace: "pre-wrap" }}
            >
              {message.thinking}
            </Typography>
          ) : null}
          {(message.tools ?? []).map((t) => (
            <Stack key={t.callId} direction="row" spacing={1} alignItems="center">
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
              <Typography variant="body2">
                {t.label}
                {t.status === "denied" ? " · denied" : t.status === "failed" ? " · failed" : ""}
              </Typography>
            </Stack>
          ))}
        </Stack>
      </Collapse>
    </Box>
  );
};

function iconFor(tool: string): string {
  if (tool.includes("db")) return "material-symbols:database-outline-rounded";
  if (tool.includes("file")) return "material-symbols:description-outline-rounded";
  if (tool.includes("search") || tool.includes("globe")) return "material-symbols:search-rounded";
  return "material-symbols:extension-outline-rounded";
}

export default MessageSteps;
