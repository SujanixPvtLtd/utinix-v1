import { useState } from "react";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";
import { btnNeutralSx, cardSx, cardTitleSx, fieldHintSx, fieldLabelSx, inputSx, splitSx } from "components/sections/projects/refStyles";

export interface ProjectInstructionsProps {
  initial: string;
  onSave: (value: string) => Promise<void> | void;
}

const ProjectInstructions = ({ initial, onSave }: ProjectInstructionsProps): JSX.Element => {
  const [value, setValue] = useState(initial);
  const [saving, setSaving] = useState(false);
  const dirty = value !== initial;

  const submit = async (): Promise<void> => {
    setSaving(true);
    try {
      await onSave(value);
    } finally {
      setSaving(false);
    }
  };

  return (
    <Box sx={splitSx}>
      <Stack spacing={2.25} sx={{ minWidth: 0 }}>
        <Stack spacing={0.75}>
          <Box component="label" htmlFor="project-instructions" sx={fieldLabelSx}>Project instructions</Box>
          <Box component="span" sx={fieldHintSx}>Utinix AI follows these in every chat in this project.</Box>
          <Box
            component="textarea"
            id="project-instructions"
            rows={10}
            value={value}
            onChange={(e: React.ChangeEvent<HTMLTextAreaElement>) => { setValue(e.target.value); }}
            sx={inputSx}
          />
        </Stack>
        <Stack direction="row" sx={{ justifyContent: "flex-end", gap: 1.25 }}>
          <Button variant="outlined" sx={btnNeutralSx} disabled={!dirty} onClick={() => { setValue(initial); }}>
            Discard changes
          </Button>
          <Button variant="contained" disabled={!dirty || saving} onClick={() => void submit()}>
            Save instructions
          </Button>
        </Stack>
      </Stack>
      <Stack spacing={1.25} sx={cardSx}>
        <Typography component="h3" sx={cardTitleSx}>Tips</Typography>
        <Box component="ul" sx={{ m: 0, pl: 2.25, color: "var(--color-text2)", fontSize: 13, lineHeight: 1.5 }}>
          <li>Say who the answers are for and what tone to use.</li>
          <li>Name the files that are the source of truth.</li>
          <li>Give formatting rules {"–"} units, number format, tables.</li>
          <li>Keep it under 300 words.</li>
        </Box>
      </Stack>
    </Box>
  );
};

export default ProjectInstructions;
