import { strokeIconPaths } from "./strokeIconPaths";

export type StrokeIconSize = "xs" | "s" | "m" | "l";
const SIZE: Record<StrokeIconSize, number> = { xs: 14, s: 16, m: 20, l: 24 };

interface Props {
  name: string;
  size?: StrokeIconSize;
}

/** The reference prototype's stroke icon set (1.8px round strokes, `currentColor`). */
const StrokeIcon = ({ name, size = "s" }: Props): JSX.Element => (
  <svg
    width={SIZE[size]}
    height={SIZE[size]}
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth={name === "more" ? 3.2 : 1.8}
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
    focusable="false"
    style={{ flex: "none" }}
  >
    <path d={strokeIconPaths[name] ?? strokeIconPaths.info ?? ""} />
  </svg>
);

export default StrokeIcon;
