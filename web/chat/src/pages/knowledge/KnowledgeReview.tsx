import { useState } from "react";
import Button from "@mui/material/Button";
import Paper from "@mui/material/Paper";
import Stack from "@mui/material/Stack";
import TextField from "@mui/material/TextField";
import Typography from "@mui/material/Typography";
import { Icon } from "@iconify/react";

export interface KnowledgeReviewItem {
  id: string;
  name: string;
  by: string;
  reason: string;
}

export interface KnowledgeReviewProps {
  items: KnowledgeReviewItem[];
  onDecide: (id: string, decision: "approve" | "reject", comment: string) => Promise<void> | void;
}

const KnowledgeReview = ({ items, onDecide }: KnowledgeReviewProps): JSX.Element => {
  const [comments, setComments] = useState<Record<string, string>>({});

  return (
    <Stack spacing={2}>
      {items.map((it) => (
        <Paper
          key={it.id}
          elevation={0}
          sx={{ p: 2.5, borderRadius: 3, border: "1px solid var(--color-line)", bgcolor: "var(--color-surface)" }}
        >
          <Stack direction="row" spacing={2} alignItems="flex-start">
            <Icon icon="material-symbols:description-outline-rounded" width={28} />
            <Stack sx={{ flex: 1 }}>
              <Typography variant="subtitle2" sx={{ fontWeight: 700 }}>{it.name}</Typography>
              <Typography variant="caption" sx={{ color: "text.secondary" }}>
                Suggested by {it.by}
              </Typography>
              <Typography variant="body2" sx={{ mt: 1, color: "text.secondary" }}>
                "{it.reason}"
              </Typography>
            </Stack>
          </Stack>
          <TextField
            placeholder="Optional comment"
            size="small"
            fullWidth
            sx={{ mt: 2 }}
            value={comments[it.id] ?? ""}
            onChange={(e) => setComments((s) => ({ ...s, [it.id]: e.target.value }))}
          />
          <Stack direction="row" justifyContent="flex-end" spacing={1} sx={{ mt: 2 }}>
            <Button
              color="error"
              onClick={() => void onDecide(it.id, "reject", comments[it.id] ?? "")}
            >
              Reject
            </Button>
            <Button
              variant="contained"
              onClick={() => void onDecide(it.id, "approve", comments[it.id] ?? "")}
            >
              Approve
            </Button>
          </Stack>
        </Paper>
      ))}
      {items.length === 0 && (
        <Paper elevation={0} sx={{ p: 4, borderRadius: 3, bgcolor: "var(--color-bg2)", textAlign: "center" }}>
          <Typography sx={{ color: "text.secondary" }}>Nothing waiting for review.</Typography>
        </Paper>
      )}
    </Stack>
  );
};

export default KnowledgeReview;
