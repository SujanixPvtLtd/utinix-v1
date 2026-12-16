import type { ReactNode } from "react";
import Box from "@mui/material/Box";
import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";

export interface PageHeaderProps {
  title: string;
  description?: string | undefined;
  actions?: ReactNode | undefined;
}

const PageHeader = ({ title, description, actions }: PageHeaderProps): JSX.Element => (
  <Stack
    direction={{ xs: "column", md: "row" }}
    spacing={2}
    sx={{ alignItems: { xs: "flex-start", md: "flex-end" }, justifyContent: "space-between", mb: 3 }}
  >
    <Box sx={{ flex: 1, minWidth: 0 }}>
      <Typography variant="h3" sx={{ fontSize: 30, fontWeight: 700, lineHeight: 1.2 }}>
        {title}
      </Typography>
      {description !== undefined && (
        <Typography sx={{ mt: 1, color: "text.secondary" }}>{description}</Typography>
      )}
    </Box>
    {actions !== undefined && (
      <Stack direction="row" spacing={1} sx={{ alignItems: "center" }}>
        {actions}
      </Stack>
    )}
  </Stack>
);

export default PageHeader;
