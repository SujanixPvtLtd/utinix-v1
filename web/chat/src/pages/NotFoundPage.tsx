import { Link as RouterLink, useNavigate } from "react-router";
import { useState } from "react";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import InputAdornment from "@mui/material/InputAdornment";
import Paper from "@mui/material/Paper";
import Stack from "@mui/material/Stack";
import TextField from "@mui/material/TextField";
import Typography from "@mui/material/Typography";
import { Icon } from "@iconify/react";

const NotFoundPage = (): JSX.Element => {
  const [q, setQ] = useState("");
  const nav = useNavigate();
  return (
    <Box sx={{ minHeight: "100vh", display: "flex", alignItems: "center", justifyContent: "center", p: 3 }}>
      <Paper elevation={0} sx={{ p: 5, borderRadius: 4, maxWidth: 520, width: "100%", border: "1px solid var(--color-line)", bgcolor: "var(--color-surface)" }}>
        <Stack spacing={2.5} sx={{ alignItems: "center" }}>
          <Icon icon="material-symbols:search-off-rounded" width={48} />
          <Typography variant="h4" sx={{ fontWeight: 700 }}>Page not found</Typography>
          <Typography variant="body2" sx={{ color: "text.secondary", textAlign: "center" }}>
            Nothing lives at this URL. Try a search or head home.
          </Typography>
          <TextField
            variant="outlined"
            fullWidth
            placeholder="Search your chats…"
            value={q}
            onChange={(e) => {
              setQ(e.target.value);
            }}
            onKeyDown={(e) => {
              if (e.key === "Enter" && q.trim() !== "") {
                void nav(`/chats?q=${encodeURIComponent(q)}`);
              }
            }}
            slotProps={{
              input: {
                startAdornment: (
                  <InputAdornment position="start">
                    <Icon icon="material-symbols:search-rounded" width={18} />
                  </InputAdornment>
                ),
              },
            }}
          />
          <Button component={RouterLink} to="/" variant="contained" fullWidth>
            Go home
          </Button>
        </Stack>
      </Paper>
    </Box>
  );
};

export default NotFoundPage;
