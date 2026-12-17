import { Icon } from "@iconify/react";
import { Divider, IconButton, Menu, MenuItem, Tooltip } from "@mui/material";
import { useState, type MouseEvent, type ReactNode } from "react";

export interface MenuItemSpec {
  key: string;
  label: string;
  icon?: string;
  onClick: () => void;
  danger?: boolean;
  divider?: boolean;
  disabled?: boolean;
}

interface Props {
  items: MenuItemSpec[];
  size?: "small" | "medium";
  icon?: string;
  tooltip?: string;
  renderTrigger?: (onClick: (e: MouseEvent<HTMLElement>) => void) => ReactNode;
}

const ThreeDotMenu = ({
  items,
  size = "small",
  icon = "material-symbols:more-vert",
  tooltip = "More",
  renderTrigger,
}: Props): JSX.Element => {
  const [anchor, setAnchor] = useState<HTMLElement | null>(null);
  const open = Boolean(anchor);
  const handleOpen = (e: MouseEvent<HTMLElement>): void => {
    e.stopPropagation();
    setAnchor(e.currentTarget);
  };
  const close = (): void => { setAnchor(null); };
  const trigger = renderTrigger ? (
    renderTrigger(handleOpen)
  ) : (
    <Tooltip title={tooltip}>
      <IconButton size={size} onClick={handleOpen} aria-label={tooltip}>
        <Icon icon={icon} width={18} />
      </IconButton>
    </Tooltip>
  );
  return (
    <>
      {trigger}
      <Menu anchorEl={anchor} open={open} onClose={close} slotProps={{ paper: { sx: { minWidth: 220, borderRadius: 2 } } }}>
        {items.map((it) => {
          const el = (
            <MenuItem
              key={it.key}
              disabled={it.disabled}
              onClick={() => {
                close();
                it.onClick();
              }}
              sx={{ gap: 1.25, color: it.danger ? "var(--color-err-t)" : "inherit", fontSize: 14 }}
            >
              {it.icon ? <Icon icon={it.icon} width={18} /> : <span style={{ width: 18 }} />}
              {it.label}
            </MenuItem>
          );
          return it.divider ? (
            <div key={it.key}>
              <Divider sx={{ my: 0.5 }} />
              {el}
            </div>
          ) : (
            el
          );
        })}
      </Menu>
    </>
  );
};

export default ThreeDotMenu;
