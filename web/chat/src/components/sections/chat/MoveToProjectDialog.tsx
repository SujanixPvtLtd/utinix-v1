import { Box, Button, Radio } from "@mui/material";
import { useState } from "react";
import useSWR from "swr";
import Dialog from "components/common/Dialog";
import { dialogListSx, dialogRowSx } from "components/common/dialogStyles";
import { colorToFg } from "components/sections/projects/ProjectCard";
import type { ProjectPage } from "services/api/types";

interface Props {
  open: boolean;
  onClose: () => void;
  onPick: (projectId: string | null) => void;
}

const NONE = "";

const MoveToProjectDialog = ({ open, onClose, onPick }: Props): JSX.Element => {
  const { data } = useSWR<ProjectPage>(open ? "/projects?tab=mine" : null);
  const [pick, setPick] = useState<string | null>(null);
  const close = (): void => {
    setPick(null);
    onClose();
  };
  return (
    <Dialog
      open={open}
      onClose={close}
      title="Move to project"
      actions={
        <>
          <Button onClick={close}>Cancel</Button>
          <Button
            variant="contained"
            disabled={pick === null}
            onClick={() => {
              if (pick === null) return;
              onPick(pick === NONE ? null : pick);
              close();
            }}
          >
            Move
          </Button>
        </>
      }
    >
      <Box role="radiogroup" aria-label="Project" sx={{ ...dialogListSx, maxHeight: 420 }}>
        {(data?.items ?? []).map((p) => (
          <Box component="label" key={p.id} sx={dialogRowSx}>
            <Radio size="small" name="move-project" checked={pick === p.id} onChange={() => { setPick(p.id); }} />
            <Box sx={{ width: 8, height: 8, borderRadius: "50%", flex: "none", bgcolor: colorToFg[p.color] }} />
            <Box sx={{ flex: 1, minWidth: 0 }}>{p.name}</Box>
            <Box sx={{ fontSize: 12, color: "var(--color-text2)" }}>{`${String(p.filesCount ?? 0)} files`}</Box>
          </Box>
        ))}
        <Box component="label" sx={dialogRowSx}>
          <Radio size="small" name="move-project" checked={pick === NONE} onChange={() => { setPick(NONE); }} />
          <Box sx={{ flex: 1, color: "var(--color-text2)" }}>No project</Box>
        </Box>
      </Box>
    </Dialog>
  );
};

export default MoveToProjectDialog;
