import { Icon } from "@iconify/react";
import { Chip, Stack } from "@mui/material";
import { useChat } from "providers/ChatProvider";
import type { SourceChipsBlockData } from "./types";

const SourceChipsBlock = ({ block }: { block: SourceChipsBlockData }): JSX.Element => {
  const { openSource } = useChat();
  return (
    <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap>
      {block.ids.map((id) => (
        <Chip
          key={id}
          size="small"
          icon={<Icon icon="material-symbols:menu-book-outline-rounded" width={14} />}
          label={id}
          onClick={() => openSource(id)}
          sx={{
            background: "var(--color-bg2)",
            color: "var(--color-text2)",
            fontSize: 12.5,
            borderRadius: 99,
            "&:hover": { background: "var(--color-bg3)", color: "var(--color-text)" },
          }}
        />
      ))}
    </Stack>
  );
};

export default SourceChipsBlock;
