import { Chip, Stack, Table, TableBody, TableCell, TableHead, TableRow, Typography } from "@mui/material";
import type { TransBlockData } from "./types";

const TransBlock = ({ block }: { block: TransBlockData }): JSX.Element => (
  <Table size="small">
    <TableHead>
      <TableRow>
        <TableCell sx={{ fontWeight: 600, color: "var(--color-text2)" }}>Language</TableCell>
        <TableCell sx={{ fontWeight: 600, color: "var(--color-text2)" }}>Translation</TableCell>
        <TableCell sx={{ fontWeight: 600, color: "var(--color-text2)" }}>SMS parts</TableCell>
      </TableRow>
    </TableHead>
    <TableBody>
      {block.items.map((it, i) => (
        <TableRow key={i}>
          <TableCell>
            <Stack direction="row" spacing={0.75} sx={{ alignItems: "center" }}>
              <Chip size="small" label={it.bcp47} sx={{ height: 20, fontSize: 11 }} />
              <Typography variant="body2">{it.lang}</Typography>
            </Stack>
          </TableCell>
          <TableCell sx={{ whiteSpace: "pre-wrap" }}>{it.text}</TableCell>
          <TableCell>{it.smsParts}</TableCell>
        </TableRow>
      ))}
    </TableBody>
  </Table>
);

export default TransBlock;
