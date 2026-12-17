import { Box, Button, Stack, Typography } from "@mui/material";
import { useChat } from "providers/ChatProvider";
import type { AskBlockData } from "./types";

const AskBlock = ({ block }: { block: AskBlockData }): JSX.Element => {
  const { sendMessage } = useChat();
  return (
    <Stack spacing={1}>
      <Typography variant="body2" sx={{ fontWeight: 600 }}>
        {block.question}
      </Typography>
      <Stack spacing={1}>
        {block.options.map((opt, i) => (
          <Button
            key={i}
            variant="outlined"
            onClick={() => { sendMessage(opt.text); }}
            sx={{
              justifyContent: "flex-start",
              textTransform: "none",
              gap: 1.25,
              borderColor: "var(--color-line2)",
              color: "var(--color-text)",
              "&:hover": { borderColor: "var(--color-primary)", background: "var(--color-primary-l)" },
            }}
          >
            <Box
              sx={{
                width: 24,
                height: 24,
                borderRadius: 1,
                background: "var(--color-bg2)",
                color: "var(--color-text2)",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                fontSize: 11,
                fontWeight: 700,
              }}
            >
              {String.fromCharCode(65 + i)}
            </Box>
            <Stack spacing={0} sx={{ alignItems: "flex-start" }}>
              <span>{opt.text}</span>
              {opt.hint ? (
                <Typography variant="caption" color="text.secondary">
                  {opt.hint}
                </Typography>
              ) : null}
            </Stack>
          </Button>
        ))}
      </Stack>
    </Stack>
  );
};

export default AskBlock;
