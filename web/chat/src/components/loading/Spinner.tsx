import Box from "@mui/material/Box";
import CircularProgress from "@mui/material/CircularProgress";

interface Props {
  size?: number;
  color?: "primary" | "inherit" | "secondary";
}

const Spinner = ({ size = 24, color = "primary" }: Props): React.ReactElement => (
  <Box
    sx={{
      display: "flex",
      alignItems: "center",
      justifyContent: "center",
      p: 1,
    }}
  >
    <CircularProgress size={size} color={color} thickness={4.5} />
  </Box>
);

export default Spinner;
