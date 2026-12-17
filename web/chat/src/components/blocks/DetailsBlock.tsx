import { Accordion, AccordionDetails, AccordionSummary, Stack, Typography } from "@mui/material";
import { Icon } from "@iconify/react";
import BlockRenderer from "./BlockRenderer";
import type { BlockCtx, DetailsBlockData } from "./types";

interface Props {
  block: DetailsBlockData;
  ctx: BlockCtx;
}

const DetailsBlock = ({ block, ctx }: Props): JSX.Element => (
  <Accordion
    disableGutters
    elevation={0}
    sx={{
      border: "1px solid var(--color-line)",
      borderRadius: 2,
      background: "var(--color-surface)",
      "&:before": { display: "none" },
    }}
  >
    <AccordionSummary expandIcon={<Icon icon="material-symbols:expand-more-rounded" width={20} />}>
      <Typography variant="body2" color="text.secondary">
        {block.summary}
      </Typography>
    </AccordionSummary>
    <AccordionDetails>
      <Stack spacing={1.5}>
        {block.blocks.map((inner, i) => (
          <BlockRenderer key={i} block={inner} ctx={ctx} index={i} />
        ))}
      </Stack>
    </AccordionDetails>
  </Accordion>
);

export default DetailsBlock;
