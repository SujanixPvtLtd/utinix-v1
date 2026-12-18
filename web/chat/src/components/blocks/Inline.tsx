import { Fragment } from "react";
import { renderWithCites } from "./renderWithCites";
import type { BlockCtx } from "./types";

// Inline text for blocks. The only markup channel is `**bold**`, `` `code` `` and `[cite ref=N]`;
// everything else is plain text, so model-supplied HTML can never reach the DOM.
const TOKEN = /(\*\*[^*]+\*\*|`[^`]+`)/g;

interface Props {
  text: string;
  ctx?: BlockCtx | undefined;
  /** Colour for **bold** runs (table cells highlight flagged values in the primary colour). */
  boldColor?: string;
}

const Inline = ({ text, ctx, boldColor }: Props): JSX.Element => (
  <>
    {text.split(TOKEN).map((part, i) => {
      if (part.startsWith("**") && part.endsWith("**") && part.length > 4) {
        return (
          <b key={i} style={boldColor !== undefined ? { color: boldColor } : undefined}>
            {part.slice(2, -2)}
          </b>
        );
      }
      if (part.startsWith("`") && part.endsWith("`") && part.length > 2) {
        return (
          <code key={i} style={{ fontFamily: "var(--font-mono, ui-monospace, monospace)", fontSize: "0.92em", background: "var(--color-bg2)", borderRadius: 4, padding: "0 4px" }}>
            {part.slice(1, -1)}
          </code>
        );
      }
      return <Fragment key={i}>{ctx !== undefined ? renderWithCites(part, ctx) : part}</Fragment>;
    })}
  </>
);

export default Inline;
