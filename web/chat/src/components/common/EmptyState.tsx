import { Icon } from "@iconify/react";
import { Box, Button, Stack, Typography } from "@mui/material";
import type { ReactNode } from "react";

interface Props {
  title: string;
  subtitle?: string;
  icon?: string;
  action?: { label: string; onClick: () => void; icon?: string };
  compact?: boolean;
  children?: ReactNode;
}

const EmptyState = ({ title, subtitle, icon = "material-symbols:inbox-outline-rounded", action, compact, children }: Props): JSX.Element => (
  <Stack
    alignItems="center"
    justifyContent="center"
    spacing={1.5}
    sx={{
      py: compact ? 4 : 8,
      px: 3,
      textAlign: "center",
      color: "var(--color-text2)",
    }}
  >
    <Box
      sx={{
        width: compact ? 44 : 56,
        height: compact ? 44 : 56,
        borderRadius: "50%",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        background: "var(--color-bg2)",
        color: "var(--color-text3)",
      }}
    >
      <Icon icon={icon} width={compact ? 24 : 28} />
    </Box>
    <Typography variant="h6" sx={{ fontWeight: 600, color: "var(--color-text)" }}>
      {title}
    </Typography>
    {subtitle ? (
      <Typography variant="body2" sx={{ maxWidth: 420 }}>
        {subtitle}
      </Typography>
    ) : null}
    {children}
    {action ? (
      <Button
        variant="contained"
        onClick={action.onClick}
        startIcon={action.icon ? <Icon icon={action.icon} width={18} /> : undefined}
        sx={{ mt: 1 }}
      >
        {action.label}
      </Button>
    ) : null}
  </Stack>
);

export default EmptyState;
