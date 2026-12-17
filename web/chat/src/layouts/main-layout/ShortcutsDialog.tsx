import Box from "@mui/material/Box";
import Dialog from "@mui/material/Dialog";
import DialogContent from "@mui/material/DialogContent";
import DialogTitle from "@mui/material/DialogTitle";
import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";

const rows: Array<[string, string[]]> = [
  ["Search or jump to", ["Ctrl K", "/"]],
  ["New chat", ["Ctrl Shift O"]],
  ["Send message", ["Enter"]],
  ["New line", ["Shift Enter"]],
  ["Toggle side panel", ["Ctrl B"]],
  ["Close dialog or panel", ["Esc"]],
];

const Kbd = ({ children }: { children: string }): JSX.Element => (
  <Box
    component="kbd"
    sx={{
      fontFamily: "ui-monospace, monospace",
      fontSize: 11,
      px: 0.75,
      py: 0.25,
      borderRadius: 1,
      border: "1px solid var(--color-line2)",
      bgcolor: "var(--color-bg)",
    }}
  >
    {children}
  </Box>
);

const ShortcutsDialog = ({ open, onClose }: { open: boolean; onClose: () => void }): JSX.Element => (
  <Dialog open={open} onClose={onClose} fullWidth maxWidth="xs">
    <DialogTitle>Keyboard shortcuts</DialogTitle>
    <DialogContent>
      <Stack divider={<Box sx={{ borderBottom: "1px solid var(--color-line)" }} />}>
        {rows.map(([label, keys]) => (
          <Stack key={label} direction="row" sx={{ py: 1, alignItems: "center", justifyContent: "space-between" }}>
            <Typography variant="body2">{label}</Typography>
            <Stack direction="row" spacing={0.75} sx={{ alignItems: "center" }}>
              {keys.map((k, i) => (
                <Stack key={k} direction="row" spacing={0.75} sx={{ alignItems: "center" }}>
                  {i > 0 && (
                    <Typography variant="caption" color="text.secondary">
                      or
                    </Typography>
                  )}
                  <Kbd>{k}</Kbd>
                </Stack>
              ))}
            </Stack>
          </Stack>
        ))}
      </Stack>
    </DialogContent>
  </Dialog>
);

export default ShortcutsDialog;
