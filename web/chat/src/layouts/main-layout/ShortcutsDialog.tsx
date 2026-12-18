import { Fragment } from "react";
import Box from "@mui/material/Box";
import Dialog from "components/common/Dialog";

const rows: Array<[string, string[]]> = [
  ["Search or jump to", ["Ctrl K", "/"]],
  ["New chat", ["Ctrl Shift O"]],
  ["Send message", ["Enter"]],
  ["New line", ["Shift Enter"]],
  ["Toggle side panel", ["Ctrl B"]],
  ["Close dialog or panel", ["Esc"]],
];

const cellSx = { p: "11px 14px", borderBottom: "1px solid var(--color-line)", textAlign: "left", verticalAlign: "middle" } as const;

/** Mockup `kbd` (app.css): 11.5 px, 1 px 6 px padding, 5 px radius. */
const Kbd = ({ children }: { children: string }): JSX.Element => (
  <Box
    component="kbd"
    sx={{
      fontFamily: "inherit",
      fontSize: 11.5,
      px: "6px",
      py: "1px",
      borderRadius: "5px",
      border: "1px solid var(--color-line2)",
      bgcolor: "var(--color-bg)",
      color: "var(--color-text2)",
    }}
  >
    {children}
  </Box>
);

const ShortcutsDialog = ({ open, onClose }: { open: boolean; onClose: () => void }): JSX.Element => (
  <Dialog open={open} onClose={onClose} title="Keyboard shortcuts">
    <Box
      component="table"
      sx={{ width: "100%", borderCollapse: "separate", borderSpacing: 0, fontSize: 14, "& tr:last-of-type td": { borderBottom: 0 } }}
    >
      <tbody>
        {rows.map(([label, keys]) => (
          <tr key={label}>
            <Box component="td" sx={cellSx}>{label}</Box>
            <Box component="td" sx={{ ...cellSx, textAlign: "right" }}>
              {keys.map((k, i) => (
                <Fragment key={k}>
                  {i > 0 && " or "}
                  <Kbd>{k}</Kbd>
                </Fragment>
              ))}
            </Box>
          </tr>
        ))}
      </tbody>
    </Box>
  </Dialog>
);

export default ShortcutsDialog;
