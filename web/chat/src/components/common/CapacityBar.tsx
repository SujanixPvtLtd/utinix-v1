import Box from "@mui/material/Box";
import LinearProgress from "@mui/material/LinearProgress";
import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";

export interface CapacityBarProps {
  label?: string;
  usedPct: number;
  detailText?: string;
}

const CapacityBar = ({ label, usedPct, detailText }: CapacityBarProps): JSX.Element => {
  const pct = Math.max(0, Math.min(100, usedPct));
  const tone = pct >= 90 ? "err" : pct >= 70 ? "warn" : "ok";
  const color =
    tone === "err"
      ? "var(--color-err-t)"
      : tone === "warn"
        ? "var(--color-warn-t)"
        : "var(--color-primary)";
  return (
    <Box>
      <Stack direction="row" sx={{ alignItems: "center", justifyContent: "space-between", mb: 0.5 }}>
        {label !== undefined && (
          <Typography variant="body2" sx={{ color: "text.secondary", fontWeight: 500 }}>
            {label}
          </Typography>
        )}
        <Typography variant="caption" sx={{ color: "text.secondary" }}>
          {detailText ?? `${String(Math.round(pct))}% used`}
        </Typography>
      </Stack>
      <LinearProgress
        variant="determinate"
        value={pct}
        sx={{
          height: 8,
          borderRadius: 4,
          bgcolor: "var(--color-line2)",
          "& .MuiLinearProgress-bar": { bgcolor: color, borderRadius: 4 },
        }}
      />
    </Box>
  );
};

export default CapacityBar;
