import { Box } from "@mui/material";
import { wordDiff } from "lib/diff";
import type { DiffBlockData } from "./types";

const DiffBlock = ({ block }: { block: DiffBlockData }): JSX.Element => {
  const ops = wordDiff(block.before, block.after);
  return (
    <Box
      sx={{
        border: "1px solid var(--color-line)",
        borderRadius: 2,
        p: 1.75,
        fontSize: 14.5,
        lineHeight: 1.8,
        background: "var(--color-surface)",
        whiteSpace: "pre-wrap",
        wordBreak: "break-word",
      }}
    >
      {ops.map((o, i) => {
        if (o.op === "=") return <span key={i}>{o.s}</span>;
        if (o.op === "+") {
          return (
            <ins
              key={i}
              style={{
                background: "var(--color-ok-l)",
                color: "var(--color-ok-t)",
                textDecoration: "none",
                borderRadius: 3,
                padding: "0 2px",
              }}
            >
              {o.s}
            </ins>
          );
        }
        return (
          <del
            key={i}
            style={{
              background: "var(--color-err-l)",
              color: "var(--color-err-t)",
              borderRadius: 3,
              padding: "0 2px",
            }}
          >
            {o.s}
          </del>
        );
      })}
    </Box>
  );
};

export default DiffBlock;
