import { Box, Stack, Tab, Tabs, Typography } from "@mui/material";
import { useState } from "react";
import type { RunBlockData } from "./types";

const RunBlock = ({ block }: { block: RunBlockData }): JSX.Element => {
  const [tab, setTab] = useState<"script" | "out">("script");
  return (
    <Box sx={{ border: "1px solid var(--color-line)", borderRadius: 2, background: "var(--color-surface)", overflow: "hidden" }}>
      <Stack direction="row" spacing={1} sx={{ alignItems: "center", px: 1.5, pt: 0.5, borderBottom: "1px solid var(--color-line)" }}>
        <Tabs
          value={tab}
          onChange={(_, v: "script" | "out") => { setTab(v); }}
          sx={{ minHeight: 36, "& .MuiTab-root": { minHeight: 36, fontSize: 13, textTransform: "none" } }}
        >
          <Tab label="Script" value="script" />
          <Tab label="Output" value="out" disabled={!block.stdout} />
        </Tabs>
        <Typography variant="caption" color="text.secondary" sx={{ ml: "auto" }}>
          {block.lang}
        </Typography>
      </Stack>
      <Box
        component="pre"
        sx={{
          m: 0,
          p: 2,
          fontSize: 13,
          fontFamily: "var(--font-mono)",
          lineHeight: 1.6,
          overflowX: "auto",
          color: tab === "script" ? "var(--color-text)" : "var(--color-text2)",
          background: tab === "script" ? "var(--color-bg2)" : "var(--color-surface)",
        }}
      >
        {tab === "script" ? block.script : block.stdout ?? ""}
      </Box>
    </Box>
  );
};

export default RunBlock;
