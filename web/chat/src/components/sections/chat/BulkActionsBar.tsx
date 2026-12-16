import { Icon } from "@iconify/react";
import { Box, Button, Stack, Typography } from "@mui/material";

interface Props {
  count: number;
  onMove: () => void;
  onDelete: () => void;
  onClear: () => void;
}

const BulkActionsBar = ({ count, onMove, onDelete, onClear }: Props): JSX.Element | null => {
  if (count === 0) return null;
  return (
    <Box
      sx={{
        position: "sticky",
        top: 0,
        zIndex: 5,
        background: "var(--color-surface)",
        border: "1px solid var(--color-line)",
        borderRadius: 2,
        p: 1.25,
      }}
    >
      <Stack direction="row" alignItems="center" spacing={1.5}>
        <Typography variant="body2" sx={{ fontWeight: 600 }}>
          {count} selected
        </Typography>
        <Box sx={{ flex: 1 }} />
        <Button size="small" startIcon={<Icon icon="material-symbols:folder-outline-rounded" width={16} />} onClick={onMove}>
          Move to project
        </Button>
        <Button
          size="small"
          color="error"
          startIcon={<Icon icon="material-symbols:delete-outline-rounded" width={16} />}
          onClick={onDelete}
        >
          Delete
        </Button>
        <Button size="small" variant="text" onClick={onClear}>
          Clear
        </Button>
      </Stack>
    </Box>
  );
};

export default BulkActionsBar;
