import { useState } from "react";
import useSWR from "swr";
import Button from "@mui/material/Button";
import Divider from "@mui/material/Divider";
import Menu from "@mui/material/Menu";
import MenuItem from "@mui/material/MenuItem";
import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";
import { Icon } from "@iconify/react";

interface Workspace {
  id: string;
  name: string;
  tier?: string;
}

const WorkspaceSwitcher = (): JSX.Element => {
  const [anchor, setAnchor] = useState<HTMLElement | null>(null);
  const { data } = useSWR<{ current: Workspace; others: Workspace[] }>("/workspaces");

  return (
    <>
      <Button
        onClick={(e) => setAnchor(e.currentTarget)}
        endIcon={<Icon icon="material-symbols:expand-more-rounded" width={18} />}
        sx={{ color: "inherit", fontWeight: 600 }}
      >
        {data?.current.name ?? "Workspace"}
      </Button>
      <Menu
        anchorEl={anchor}
        open={anchor !== null}
        onClose={() => setAnchor(null)}
        anchorOrigin={{ vertical: "bottom", horizontal: "left" }}
        transformOrigin={{ vertical: "top", horizontal: "left" }}
        slotProps={{ paper: { sx: { minWidth: 240 } } }}
      >
        <MenuItem disabled>
          <Stack>
            <Typography sx={{ fontWeight: 700, fontSize: 13 }}>{data?.current.name}</Typography>
            {data?.current.tier !== undefined && (
              <Typography variant="caption" sx={{ color: "text.secondary" }}>
                {data.current.tier}
              </Typography>
            )}
          </Stack>
        </MenuItem>
        <Divider />
        {(data?.others ?? []).map((w) => (
          <MenuItem key={w.id} onClick={() => setAnchor(null)}>
            {w.name}
          </MenuItem>
        ))}
      </Menu>
    </>
  );
};

export default WorkspaceSwitcher;
