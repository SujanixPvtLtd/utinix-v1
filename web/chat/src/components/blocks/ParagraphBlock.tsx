import { Typography } from "@mui/material";
import { Fragment } from "react";
import CiteButton from "./CiteButton";
import type { BlockCtx, ParagraphBlockData } from "./types";

interface Props {
  block: ParagraphBlockData;
  ctx: BlockCtx;
}

// Splits a server-provided paragraph string on [cite ref=N] tokens and returns
// a React tree. No HTML injection ever — the tokens are the only markup channel.
function renderWithCites(text: string, ctx: BlockCtx): JSX.Element[] {
  const parts: JSX.Element[] = [];
  const re = /\[cite ref=(\d+)\]/g;
  let last = 0;
  let m: RegExpExecArray | null;
  let idx = 0;
  while ((m = re.exec(text)) !== null) {
    if (m.index > last) {
      parts.push(
        <Fragment key={`t-${String(idx)}`}>{text.slice(last, m.index)}</Fragment>,
      );
      idx += 1;
    }
    const refN = Number(m[1] ?? "0");
    parts.push(<CiteButton key={`c-${String(idx)}`} refN={refN} ctx={ctx} />);
    idx += 1;
    last = m.index + m[0].length;
  }
  if (last < text.length) {
    parts.push(<Fragment key={`t-${String(idx)}`}>{text.slice(last)}</Fragment>);
  }
  return parts;
}

const ParagraphBlock = ({ block, ctx }: Props): JSX.Element => (
  <Typography component="p" sx={{ m: 0, lineHeight: 1.65, color: "var(--color-text)" }}>
    {renderWithCites(block.text, ctx)}
  </Typography>
);

export default ParagraphBlock;
