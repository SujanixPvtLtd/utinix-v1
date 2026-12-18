import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Drawer from "@mui/material/Drawer";
import IconButton from "@mui/material/IconButton";
import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";
import { Icon } from "@iconify/react";
import { relativeTime } from "lib/relativeTime";
import { btnNeutralSx } from "components/sections/projects/refStyles";
import {
  categoryLabel,
  ConnectorBadge,
  type ConnectorCardData,
  type ConnectorTone,
} from "components/sections/connectors/ConnectorCard";

export type ToolPolicy = "always" | "ask" | "blocked" | "blockedByAdmin";

export interface ConnectorToolRow {
  tool: string;
  desc: string;
  policy: ToolPolicy;
}

export interface ConnectorDetail {
  id: string;
  name: string;
  short: string;
  tone: ConnectorTone;
  category: ConnectorCardData["category"];
  custom?: boolean;
  status: "connected" | "expired" | "available";
  desc: string;
  tools: ConnectorToolRow[];
  /** Signed-in account, when connected. */
  account?: string;
  /** ISO time of the last tool call, when connected. */
  lastUsedAt?: string;
}

export interface ConnectorDetailDrawerProps {
  detail: ConnectorDetail | null;
  onClose: () => void;
  onSetPolicy: (tool: string, policy: ToolPolicy) => void;
  onConnect: () => void;
  onDisconnect: () => void;
  onReconnect: () => void;
}

const badge = {
  connected: { label: "Connected", bg: "var(--color-ok-l)", fg: "var(--color-ok-t)" },
  expired: { label: "Sign-in expired", bg: "var(--color-warn-l)", fg: "var(--color-warn-t)" },
  available: { label: "Available", bg: "var(--color-bg2)", fg: "var(--color-text2)" },
} as const;

const selectSx = {
  width: 150, height: 32, fontSize: 13, px: "12px", pr: "30px", borderRadius: "8px", border: "1px solid var(--color-line2)",
  bgcolor: "var(--color-surface)", color: "var(--color-text)", fontFamily: "inherit", appearance: "none", cursor: "pointer",
  backgroundImage: "linear-gradient(45deg,transparent 50%,var(--color-text2) 50%),linear-gradient(135deg,var(--color-text2) 50%,transparent 50%)",
  backgroundPosition: "calc(100% - 15px) 13px,calc(100% - 10px) 13px", backgroundSize: "5px 5px", backgroundRepeat: "no-repeat",
  "&:disabled": { opacity: 0.6, cursor: "not-allowed" },
} as const;

const ConnectorDetailDrawer = ({
  detail,
  onClose,
  onSetPolicy,
  onConnect,
  onDisconnect,
  onReconnect,
}: ConnectorDetailDrawerProps): JSX.Element => {
  const writeAccess =
    detail?.tools.some((t) => t.policy !== "blockedByAdmin" && /create|post|upload|send/.test(t.tool)) === true;
  return (
    <Drawer anchor="right" open={detail !== null} onClose={onClose}>
      <Box sx={{ width: { xs: "100vw", sm: 480 }, display: "flex", flexDirection: "column", height: "100%" }}>
        <Stack direction="row" sx={{ alignItems: "center", gap: 1.5, px: 2.5, py: 2.25, borderBottom: "1px solid var(--color-line)" }}>
          {detail !== null && <ConnectorBadge short={detail.short} tone={detail.tone} />}
          <Box sx={{ flex: 1, minWidth: 0 }}>
            <Typography component="h2" sx={{ fontSize: 18, fontWeight: 700, lineHeight: 1.25 }}>{detail?.name ?? "Connector"}</Typography>
            {detail !== null && (
              <Box sx={{ fontSize: 13, color: "var(--color-text2)" }}>
                {categoryLabel[detail.category]}
                {detail.custom === true ? " · Custom MCP server" : ""}
              </Box>
            )}
          </Box>
          <IconButton onClick={onClose} aria-label="Close" sx={{ width: 34, height: 34, borderRadius: "8px", color: "var(--color-text2)" }}>
            <Icon icon="material-symbols:close-rounded" width={16} />
          </IconButton>
        </Stack>
        <Stack spacing={2.25} sx={{ p: 2.5, flex: 1, overflowY: "auto" }}>
          {detail !== null && (
            <>
              <Stack direction="row" sx={{ alignItems: "center", gap: 1.25 }}>
                <Box component="span" sx={{ display: "inline-flex", fontSize: 12, fontWeight: 500, px: "9px", py: "2px", borderRadius: "99px", bgcolor: badge[detail.status].bg, color: badge[detail.status].fg }}>
                  {badge[detail.status].label}
                </Box>
                {detail.status === "connected" && detail.account !== undefined && (
                  <Box component="span" sx={{ fontSize: 12, color: "var(--color-text2)" }}>
                    as {detail.account}{detail.lastUsedAt !== undefined ? ` · last used ${relativeTime(detail.lastUsedAt)}` : ""}
                  </Box>
                )}
              </Stack>
              <Box component="p" sx={{ m: 0 }}>{detail.desc}</Box>
              <Stack spacing={1.25}>
                <Box sx={{ fontSize: 13, fontWeight: 600 }}>Tools and permissions</Box>
                <Box sx={{ border: "1px solid var(--color-line)", borderRadius: "14px", overflow: "hidden" }}>
                  {detail.tools.map((t) => (
                    <Stack key={t.tool} direction="row" sx={{ alignItems: "center", gap: 1.75, px: 2.25, py: 1.75, borderBottom: "1px solid var(--color-line)", "&:last-child": { borderBottom: 0 } }}>
                      <Box component="span" sx={{ flex: 1, minWidth: 0 }}>
                        <Box component="code" sx={{ fontSize: 13, fontFamily: "ui-monospace, SFMono-Regular, Menlo, monospace" }}>{t.tool}</Box>
                        <Box component="span" sx={{ display: "block", fontSize: 12, color: "var(--color-text2)" }}>{t.desc}</Box>
                      </Box>
                      <Box
                        component="select"
                        aria-label={`Permission for ${t.tool}`}
                        value={t.policy}
                        disabled={t.policy === "blockedByAdmin"}
                        onChange={(e: React.ChangeEvent<HTMLSelectElement>) => { onSetPolicy(t.tool, e.target.value as ToolPolicy); }}
                        sx={selectSx}
                      >
                        <option value="always">Always allow</option>
                        <option value="ask">Ask each time</option>
                        <option value="blocked">Blocked</option>
                        {t.policy === "blockedByAdmin" && <option value="blockedByAdmin">Blocked by admin</option>}
                      </Box>
                    </Stack>
                  ))}
                </Box>
              </Stack>
              <Stack spacing={1.25} sx={{ fontSize: 13 }}>
                <Box sx={{ fontWeight: 600 }}>Data access</Box>
                {([
                  ["Access level", writeAccess ? "Read, and write with approval" : "Read-only"],
                  ["Authentication", "Single sign-on (Azure AD)"],
                  ["Available to", detail.custom === true ? "Billing Ops, IT" : "Everyone"],
                ] as const).map(([k, v]) => (
                  <Stack key={k} direction="row" sx={{ alignItems: "center", gap: 1.25 }}>
                    <Box component="span" sx={{ width: 120, color: "var(--color-text2)" }}>{k}</Box>
                    {v}
                  </Stack>
                ))}
              </Stack>
            </>
          )}
        </Stack>
        {detail !== null && (
          <Stack direction="row" sx={{ justifyContent: "flex-end", gap: 1, px: 2.5, py: 1.75, borderTop: "1px solid var(--color-line)" }}>
            {detail.status === "connected" ? (
              <>
                <Button variant="outlined" onClick={onDisconnect} sx={{ ...btnNeutralSx, color: "var(--color-err-t)", borderColor: "var(--color-err-l)", "&:hover": { bgcolor: "var(--color-err-l)", borderColor: "var(--color-err-l)" } }}>Disconnect</Button>
                <Button variant="contained" onClick={onClose}>Done</Button>
              </>
            ) : (
              <>
                <Button variant="outlined" sx={btnNeutralSx} onClick={onClose}>Cancel</Button>
                <Button variant="contained" onClick={detail.status === "expired" ? onReconnect : onConnect}>
                  {detail.status === "expired" ? "Reconnect" : "Connect"}
                </Button>
              </>
            )}
          </Stack>
        )}
      </Box>
    </Drawer>
  );
};

export default ConnectorDetailDrawer;
