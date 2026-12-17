import {
  Dialog as MuiDialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  IconButton,
  Stack,
  Typography,
} from "@mui/material";
import { Icon } from "@iconify/react";
import type { ReactNode } from "react";

interface Props {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  width?: "sm" | "md" | "lg";
  actions?: ReactNode;
  children: ReactNode;
  disableBackdropClose?: boolean;
}

const widthMap = { sm: 480, md: 600, lg: 800 } as const;

const Dialog = ({ open, onClose, title, subtitle, width = "sm", actions, children, disableBackdropClose }: Props): JSX.Element => (
  <MuiDialog
    open={open}
    onClose={disableBackdropClose ? undefined : onClose}
    slotProps={{ paper: { sx: { width: widthMap[width], maxWidth: "100%", borderRadius: 3 } } }}
  >
    <DialogTitle sx={{ display: "flex", alignItems: "flex-start", gap: 2, pt: 2.5, pb: subtitle ? 0.5 : 1 }}>
      <Stack flex={1} spacing={0.25}>
        <Typography variant="h6" sx={{ fontWeight: 700 }}>
          {title}
        </Typography>
        {subtitle ? (
          <Typography variant="body2" color="text.secondary">
            {subtitle}
          </Typography>
        ) : null}
      </Stack>
      <IconButton onClick={onClose} aria-label="Close" size="small">
        <Icon icon="material-symbols:close-rounded" width={20} />
      </IconButton>
    </DialogTitle>
    <DialogContent sx={{ pt: 1 }}>{children}</DialogContent>
    {actions ? <DialogActions sx={{ px: 3, pb: 2.5, gap: 1 }}>{actions}</DialogActions> : null}
  </MuiDialog>
);

export default Dialog;
