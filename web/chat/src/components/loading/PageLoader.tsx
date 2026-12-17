import Box from "@mui/material/Box";
import CircularProgress from "@mui/material/CircularProgress";
import Typography from "@mui/material/Typography";

interface Props {
  label?: string;
}

const PageLoader = ({ label }: Props): React.ReactElement => (
  <Box
    role="status"
    aria-live="polite"
    sx={{
      minHeight: "60vh",
      display: "flex",
      flexDirection: "column",
      alignItems: "center",
      justifyContent: "center",
      gap: 2,
      color: "text.secondary",
    }}
  >
    <CircularProgress size={28} thickness={4.5} />
    {label != null && (
      <Typography variant="body2" color="text.secondary">
        {label}
      </Typography>
    )}
  </Box>
);

export default PageLoader;
