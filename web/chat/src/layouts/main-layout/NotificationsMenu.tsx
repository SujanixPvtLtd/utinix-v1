import { useState } from "react";
import useSWR from "swr";
import { Link as RouterLink } from "react-router";
import Badge from "@mui/material/Badge";
import Box from "@mui/material/Box";
import Divider from "@mui/material/Divider";
import IconButton from "@mui/material/IconButton";
import Menu from "@mui/material/Menu";
import MenuItem from "@mui/material/MenuItem";
import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";
import { Icon } from "@iconify/react";

interface Notification {
  id: string;
  title: string;
  subtitle: string;
  href?: string;
  when: string;
  seen: boolean;
}

const NotificationsMenu = (): JSX.Element => {
  const [anchor, setAnchor] = useState<HTMLElement | null>(null);
  const { data } = useSWR<{ items: Notification[] }>("/notifications");
  const unseen = (data?.items ?? []).filter((n) => !n.seen).length;

  return (
    <>
      <IconButton aria-label="Notifications" onClick={(e) => setAnchor(e.currentTarget)}>
        <Badge color="primary" badgeContent={unseen} max={9}>
          <Icon icon="material-symbols:notifications-outline-rounded" width={20} />
        </Badge>
      </IconButton>
      <Menu
        anchorEl={anchor}
        open={anchor !== null}
        onClose={() => setAnchor(null)}
        anchorOrigin={{ vertical: "bottom", horizontal: "right" }}
        transformOrigin={{ vertical: "top", horizontal: "right" }}
        slotProps={{ paper: { sx: { width: 380, maxHeight: 440 } } }}
      >
        <Box sx={{ px: 2, py: 1.25 }}>
          <Typography sx={{ fontWeight: 700 }}>Notifications</Typography>
        </Box>
        <Divider />
        {(data?.items ?? []).map((n) => (
          <MenuItem
            key={n.id}
            component={RouterLink}
            to={n.href ?? "#"}
            onClick={() => setAnchor(null)}
            sx={{ whiteSpace: "normal", py: 1.25 }}
          >
            <Stack>
              <Typography sx={{ fontWeight: n.seen ? 400 : 600, fontSize: 14 }}>{n.title}</Typography>
              <Typography variant="caption" sx={{ color: "text.secondary" }}>
                {n.subtitle} · {n.when}
              </Typography>
            </Stack>
          </MenuItem>
        ))}
        {(data?.items ?? []).length === 0 && (
          <Box sx={{ px: 2, py: 3, color: "text.secondary", textAlign: "center", fontSize: 14 }}>
            You're all caught up.
          </Box>
        )}
      </Menu>
    </>
  );
};

export default NotificationsMenu;
