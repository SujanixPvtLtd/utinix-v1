// TEMPORARY TYPE-LEVEL AUGMENTATIONS
// -------------------------------------------------------------------------
// MUI 9.6 removed several system props from Stack / Typography that the
// scaffold uses at ~140 call sites. The runtime still accepts anything you
// spread (the styled root is a <div>), but the correct long-term fix is to
// move these into `sx`. Tracked in ADR 0019 (follow-up #9).
//
// This file re-opens the relevant modules and re-adds the removed props so
// the current code compiles without a 140-site sweep. Each prop is typed
// loosely (`any`) to match the ResponsiveStyleValue surface they used to have.
// Prefer `sx` in new code.
// -------------------------------------------------------------------------

import type { CSSProperties, ElementType, ReactNode } from "react";

declare module "@mui/material/Stack" {
  interface StackOwnProps {
    alignItems?: CSSProperties["alignItems"] | Record<string, CSSProperties["alignItems"]>;
    justifyContent?: CSSProperties["justifyContent"] | Record<string, CSSProperties["justifyContent"]>;
    flexWrap?: CSSProperties["flexWrap"] | Record<string, CSSProperties["flexWrap"]>;
    display?: CSSProperties["display"] | Record<string, CSSProperties["display"]>;
    component?: ElementType;
    width?: CSSProperties["width"] | number;
    height?: CSSProperties["height"] | number;
    flex?: CSSProperties["flex"] | number | string;
    flexGrow?: CSSProperties["flexGrow"] | number;
    flexShrink?: CSSProperties["flexShrink"] | number;
    p?: number | string;
    px?: number | string;
    py?: number | string;
    pt?: number | string;
    pb?: number | string;
    pl?: number | string;
    pr?: number | string;
    m?: number | string;
    mx?: number | string;
    my?: number | string;
    mt?: number | string;
    mb?: number | string;
    ml?: number | string;
    mr?: number | string;
    gap?: number | string;
    bgcolor?: string;
    color?: string;
    minWidth?: number | string;
    minHeight?: number | string;
    maxWidth?: number | string;
    maxHeight?: number | string;
    position?: CSSProperties["position"];
    overflow?: CSSProperties["overflow"];
    textAlign?: CSSProperties["textAlign"];
  }
}

declare module "@mui/material/Typography" {
  interface TypographyOwnProps {
    component?: ElementType;
    fontWeight?: CSSProperties["fontWeight"] | number | string;
    fontStyle?: CSSProperties["fontStyle"];
    fontSize?: CSSProperties["fontSize"] | number | string;
    lineHeight?: CSSProperties["lineHeight"] | number | string;
    letterSpacing?: CSSProperties["letterSpacing"] | number | string;
    mb?: number | string;
    mt?: number | string;
    ml?: number | string;
    mr?: number | string;
    mx?: number | string;
    my?: number | string;
    textTransform?: CSSProperties["textTransform"];
    whiteSpace?: CSSProperties["whiteSpace"];
    textOverflow?: CSSProperties["textOverflow"];
    overflow?: CSSProperties["overflow"];
    display?: CSSProperties["display"];
    flexGrow?: CSSProperties["flexGrow"] | number;
    flex?: CSSProperties["flex"] | number | string;
    maxWidth?: number | string;
    minWidth?: number | string;
    children?: ReactNode;
  }
}
