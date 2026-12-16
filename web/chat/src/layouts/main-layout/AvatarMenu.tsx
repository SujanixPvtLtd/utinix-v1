import { useNavigate } from "react-router";
import Menu from "@mui/material/Menu";
import MenuItem from "@mui/material/MenuItem";
import ListItemIcon from "@mui/material/ListItemIcon";
import ListItemText from "@mui/material/ListItemText";
import Divider from "@mui/material/Divider";
import Box from "@mui/material/Box";
import Typography from "@mui/material/Typography";
import { Icon } from "@iconify/react";
import { useAuth } from "providers/AuthProvider";
import { paths, externalLinks } from "routes/paths";

interface Props {
  anchorEl: HTMLElement | null;
  onClose: () => void;
}

const AvatarMenu = ({ anchorEl, onClose }: Props): React.ReactElement => {
  const navigate = useNavigate();
  const { user, workspaces, activeWorkspaceId, signOut } = useAuth();
  const activeWs = workspaces.find((w) => w.id === activeWorkspaceId);

  const go = (to: string): void => {
    onClose();
    navigate(to);
  };

  const openAdmin = (): void => {
    onClose();
    window.open(externalLinks.adminConsole, "_blank", "noopener");
  };

  const doSignOut = (): void => {
    onClose();
    void signOut();
  };

  return (
    <Menu
      open={Boolean(anchorEl)}
      anchorEl={anchorEl}
      onClose={onClose}
      slotProps={{ paper: { sx: { minWidth: 260, borderRadius: 2 } } }}
    >
      <Box sx={{ px: 2, pt: 1.5, pb: 1 }}>
        <Typography variant="subtitle2" fontWeight={700}>
          {user?.name ?? "Signed out"}
        </Typography>
        <Typography variant="caption" color="text.secondary" noWrap display="block">
          {user?.email}
        </Typography>
        {activeWs != null && (
          <Typography variant="caption" color="text.secondary" noWrap display="block">
            {activeWs.name}
          </Typography>
        )}
      </Box>
      <Divider />
      <MenuItem onClick={() => go(paths.settings("profile"))}>
        <ListItemIcon>
          <Icon icon="material-symbols:person-outline-rounded" width={18} />
        </ListItemIcon>
        <ListItemText primary="Profile" />
      </MenuItem>
      <MenuItem onClick={() => go(paths.settings("usage"))}>
        <ListItemIcon>
          <Icon icon="material-symbols:monitoring-rounded" width={18} />
        </ListItemIcon>
        <ListItemText primary="Usage" />
      </MenuItem>
      <MenuItem onClick={() => go(paths.settings("appearance"))}>
        <ListItemIcon>
          <Icon icon="material-symbols:palette-outline-rounded" width={18} />
        </ListItemIcon>
        <ListItemText primary="Appearance" />
      </MenuItem>
      <Divider />
      <MenuItem onClick={openAdmin}>
        <ListItemIcon>
          <Icon icon="material-symbols:admin-panel-settings-outline-rounded" width={18} />
        </ListItemIcon>
        <ListItemText primary="Admin console" />
        <Icon icon="material-symbols:north-east-rounded" width={14} />
      </MenuItem>
      <Divider />
      <MenuItem onClick={doSignOut}>
        <ListItemIcon>
          <Icon icon="material-symbols:logout-rounded" width={18} />
        </ListItemIcon>
        <ListItemText primary="Sign out" />
      </MenuItem>
    </Menu>
  );
};

export default AvatarMenu;
