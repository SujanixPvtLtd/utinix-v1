import { useChat } from "providers/ChatProvider";
import type { BlockCtx } from "./types";

interface Props {
  refN: number;
  ctx: BlockCtx;
}

const CiteButton = ({ refN, ctx }: Props): JSX.Element => {
  const { openSource } = useChat();
  const sourceId = ctx.citationsById[refN];
  return (
    <button
      type="button"
      onClick={() => {
        if (sourceId) openSource(sourceId);
      }}
      aria-label={`Open source ${String(refN)}`}
      style={{
        all: "unset",
        display: "inline-flex",
        alignItems: "center",
        fontSize: 11,
        fontWeight: 600,
        color: "var(--color-primary-t)",
        background: "var(--color-primary-l)",
        borderRadius: 4,
        padding: "0 4px",
        marginLeft: 2,
        verticalAlign: 2,
        cursor: sourceId ? "pointer" : "default",
        opacity: sourceId ? 1 : 0.6,
      }}
    >
      {refN}
    </button>
  );
};

export default CiteButton;
