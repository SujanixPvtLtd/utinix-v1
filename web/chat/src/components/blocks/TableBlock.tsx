import { Icon } from "@iconify/react";
import {
  Box,
  IconButton,
  Table,
  TableBody,
  TableCell,
  TableFooter,
  TableHead,
  TableRow,
  Tooltip,
} from "@mui/material";
import type { TableBlockData } from "./types";

function toCsv(head: string[], rows: string[][], foot?: string[]): string {
  const esc = (s: string): string => (/[",\n]/.test(s) ? `"${s.replaceAll('"', '""')}"` : s);
  const lines = [head.map(esc).join(","), ...rows.map((r) => r.map(esc).join(","))];
  if (foot) lines.push(foot.map(esc).join(","));
  return lines.join("\n");
}

function download(filename: string, csv: string): void {
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

const TableBlock = ({ block }: { block: TableBlockData }): JSX.Element => (
  <Box
    sx={{
      border: "1px solid var(--color-line)",
      borderRadius: 2,
      overflowX: "auto",
      position: "relative",
    }}
  >
    <Tooltip title="Download CSV">
      <IconButton
        size="small"
        sx={{ position: "absolute", top: 4, right: 4 }}
        onClick={() => { download("table.csv", toCsv(block.head, block.rows, block.foot)); }}
        aria-label="Download CSV"
      >
        <Icon icon="material-symbols:download-rounded" width={16} />
      </IconButton>
    </Tooltip>
    <Table size="small" sx={{ "& td, & th": { fontSize: 13.5 } }}>
      <TableHead>
        <TableRow sx={{ background: "var(--color-bg2)" }}>
          {block.head.map((h, i) => (
            <TableCell key={i} sx={{ fontWeight: 600, color: "var(--color-text2)" }}>
              {h}
            </TableCell>
          ))}
        </TableRow>
      </TableHead>
      <TableBody>
        {block.rows.map((row, i) => (
          <TableRow key={i}>
            {row.map((c, j) => (
              <TableCell key={j}>{c}</TableCell>
            ))}
          </TableRow>
        ))}
      </TableBody>
      {block.foot ? (
        <TableFooter>
          <TableRow>
            {block.foot.map((c, i) => (
              <TableCell key={i} sx={{ fontWeight: 600 }}>
                {c}
              </TableCell>
            ))}
          </TableRow>
        </TableFooter>
      ) : null}
    </Table>
  </Box>
);

export default TableBlock;
