import { Icon } from "@iconify/react";
import { Divider, FormControlLabel, Menu, MenuItem, Stack, Switch, Typography } from "@mui/material";
import useSWR from "swr";
import { useChat } from "providers/ChatProvider";
import type { Connector, Style } from "services/api/types";

interface Props {
  anchor: HTMLElement | null;
  open: boolean;
  onClose: () => void;
}

const ToolsMenu = ({ anchor, open, onClose }: Props): JSX.Element => {
  const { research, toggleResearch, styleId, setStyle, connectors, toggleConnector } = useChat();
  const { data: stylesRaw } = useSWR<Style[] | { items: Style[] }>(open ? "/me/styles" : null);
  const { data: connsRaw } = useSWR<Connector[] | { items: Connector[] }>(open ? "/connectors" : null);
  const styles = Array.isArray(stylesRaw) ? stylesRaw : (stylesRaw?.items ?? []);
  const conns = Array.isArray(connsRaw) ? connsRaw : (connsRaw?.items ?? []);
  return (
    <Menu
      anchorEl={anchor}
      open={open}
      onClose={onClose}
      anchorOrigin={{ vertical: "top", horizontal: "left" }}
      transformOrigin={{ vertical: "bottom", horizontal: "left" }}
      slotProps={{ paper: { sx: { minWidth: 320, borderRadius: 2 } } }}
    >
      <Stack sx={{ px: 1.5, py: 1 }}>
        <Typography variant="caption" color="text.secondary" sx={{ fontWeight: 700, letterSpacing: 0.4 }}>
          MODES
        </Typography>
        <FormControlLabel
          sx={{ ml: 0, mt: 0.5 }}
          control={<Switch size="small" checked={research} onChange={() => {
            toggleResearch();
          }} />}
          label={<Typography variant="body2">Deep research</Typography>}
        />
      </Stack>
      <Divider />
      <Stack sx={{ px: 1.5, py: 1 }}>
        <Typography variant="caption" color="text.secondary" sx={{ fontWeight: 700, letterSpacing: 0.4 }}>
          STYLE
        </Typography>
      </Stack>
      {styles.map((s) => (
        <MenuItem key={s.id} onClick={() => {
            setStyle(s.id);
          }} selected={s.id === styleId} sx={{ py: 1 }}>
          <Icon icon="material-symbols:stylus-outline-rounded" width={16} />
          <Stack sx={{ ml: 1 }}>
            <Typography variant="body2">{s.name}</Typography>
            {s.desc ? (
              <Typography variant="caption" color="text.secondary">
                {s.desc}
              </Typography>
            ) : null}
          </Stack>
        </MenuItem>
      ))}
      <Divider />
      <Stack sx={{ px: 1.5, py: 1 }}>
        <Typography variant="caption" color="text.secondary" sx={{ fontWeight: 700, letterSpacing: 0.4 }}>
          CONNECTORS
        </Typography>
      </Stack>
      {conns
        .filter((c) => c.status === "connected")
        .map((c) => (
          <MenuItem key={c.id} onClick={() => {
              toggleConnector(c.id);
            }} sx={{ py: 1 }}>
            <Icon icon="material-symbols:extension-outline-rounded" width={16} />
            <Stack sx={{ ml: 1, flex: 1 }}>
              <Typography variant="body2">{c.name}</Typography>
              <Typography variant="caption" color="text.secondary">
                {c.tools.length} tools
              </Typography>
            </Stack>
            <Switch size="small" checked={connectors.includes(c.id)} tabIndex={-1} slotProps={{ input: { readOnly: true } }} />
          </MenuItem>
        ))}
    </Menu>
  );
};

export default ToolsMenu;
