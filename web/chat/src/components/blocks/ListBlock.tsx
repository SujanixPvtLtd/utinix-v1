import type { ListBlockData } from "./types";

const ListBlock = ({ block }: { block: ListBlockData }): JSX.Element => {
  const Tag: "ol" | "ul" = block.ordered ? "ol" : "ul";
  return (
    <Tag style={{ margin: 0, paddingLeft: 22, lineHeight: 1.65, color: "var(--color-text)" }}>
      {block.items.map((it, i) => (
        <li key={i} style={{ marginBottom: 4 }}>
          {it}
        </li>
      ))}
    </Tag>
  );
};

export default ListBlock;
