import { Chip, Stack } from "@mui/material";
import { useChat } from "providers/ChatProvider";

interface Props {
  items: string[];
}

const FollowupsRow = ({ items }: Props): JSX.Element => {
  const { sendMessage } = useChat();
  return (
    <Stack direction="row" spacing={1} useFlexGap sx={{ flexWrap: "wrap" }}>
      {items.map((it, i) => (
        <Chip
          key={i}
          label={it}
          onClick={() => { sendMessage(it); }}
          sx={{
            borderRadius: 999,
            background: "var(--color-surface)",
            border: "1px solid var(--color-line)",
            color: "var(--color-text)",
            "&:hover": { background: "var(--color-bg2)" },
          }}
        />
      ))}
    </Stack>
  );
};

export default FollowupsRow;
