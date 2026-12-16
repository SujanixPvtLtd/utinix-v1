import { Icon } from "@iconify/react";
import { Box, Button, Chip, CircularProgress, Stack, Typography } from "@mui/material";
import { useChat } from "providers/ChatProvider";
import type { ActionBlockData } from "./types";
import type { BlockCtx } from "./types";

interface Props {
  block: ActionBlockData;
  ctx: BlockCtx;
  index: number;
}

const ActionBlock = ({ block, ctx, index }: Props): JSX.Element => {
  const { approveAction, cancelAction } = useChat();
  const toneByState = {
    pending: { bg: "var(--color-surface)", chip: { bg: "var(--color-warn-l)", fg: "var(--color-warn-t)", label: "Waiting for approval" } },
    busy: { bg: "var(--color-surface)", chip: { bg: "var(--color-bg2)", fg: "var(--color-text2)", label: "Running" } },
    done: { bg: "var(--color-ok-l)", chip: { bg: "var(--color-ok-l)", fg: "var(--color-ok-t)", label: "Done" } },
    cancelled: { bg: "var(--color-bg2)", chip: { bg: "var(--color-bg3)", fg: "var(--color-text2)", label: "Cancelled" } },
  } as const;
  const t = toneByState[block.state];

  return (
    <Box sx={{ borderRadius: 2, border: "1px solid var(--color-line)", background: t.bg, overflow: "hidden" }}>
      <Stack direction="row" spacing={1.5} sx={{ alignItems: "center", p: 1.5, borderBottom: "1px solid var(--color-line)" }}>
        <Box
          sx={{
            width: 36,
            height: 36,
            borderRadius: 1.25,
            background: "var(--color-primary-l)",
            color: "var(--color-primary-t)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <Icon icon="material-symbols:play-arrow-rounded" width={22} />
        </Box>
        <Stack sx={{ flex: 1, minWidth: 0 }}>
          <Typography variant="caption" color="text.secondary">
            {block.system}
          </Typography>
          <Typography variant="body2" sx={{ fontWeight: 600 }}>
            {block.title}
          </Typography>
        </Stack>
        <Chip
          size="small"
          label={t.chip.label}
          sx={{ background: t.chip.bg, color: t.chip.fg, fontWeight: 600 }}
          icon={block.state === "busy" ? <CircularProgress size={12} sx={{ color: "inherit" }} /> : undefined}
        />
      </Stack>
      <Box sx={{ px: 1.75, py: 1.25 }}>
        <Stack spacing={0.5}>
          {block.fields.map(([k, v], i) => (
            <Stack key={i} direction="row" spacing={1.25}>
              <Typography variant="caption" color="text.secondary" sx={{ minWidth: 120 }}>
                {k}
              </Typography>
              <Typography variant="body2">{v}</Typography>
            </Stack>
          ))}
          {block.ref ? (
            <Stack direction="row" spacing={1.25}>
              <Typography variant="caption" color="text.secondary" sx={{ minWidth: 120 }}>
                Reference
              </Typography>
              <Typography variant="body2" sx={{ fontFamily: "var(--font-mono)" }}>{block.ref}</Typography>
            </Stack>
          ) : null}
        </Stack>
      </Box>
      {block.state === "pending" ? (
        <Stack direction="row" spacing={1} sx={{ px: 1.5, pb: 1.5, justifyContent: "flex-end" }}>
          <Button size="small" variant="text" onClick={() => { cancelAction(ctx.messageId, index); }}>
            Cancel
          </Button>
          <Button size="small" variant="outlined">
            Edit
          </Button>
          <Button size="small" variant="contained" onClick={() => { approveAction(ctx.messageId, index); }}>
            Approve
          </Button>
        </Stack>
      ) : null}
    </Box>
  );
};

export default ActionBlock;
