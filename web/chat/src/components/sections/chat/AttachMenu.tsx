import { Icon } from "@iconify/react";
import { Menu, MenuItem, Stack, Typography } from "@mui/material";
import { useRef } from "react";

interface Props {
  anchor: HTMLElement | null;
  open: boolean;
  onClose: () => void;
  onFiles: (files: File[]) => void;
}

const AttachMenu = ({ anchor, open, onClose, onFiles }: Props): JSX.Element => {
  const ref = useRef<HTMLInputElement | null>(null);
  const pickComputer = (): void => {
    ref.current?.click();
  };
  const handleFiles = (e: React.ChangeEvent<HTMLInputElement>): void => {
    const files = Array.from(e.target.files ?? []);
    if (files.length > 0) onFiles(files);
    e.target.value = "";
    onClose();
  };
  return (
    <>
      <input ref={ref} type="file" multiple hidden onChange={handleFiles} />
      <Menu
        anchorEl={anchor}
        open={open}
        onClose={onClose}
        anchorOrigin={{ vertical: "top", horizontal: "left" }}
        transformOrigin={{ vertical: "bottom", horizontal: "left" }}
        slotProps={{ paper: { sx: { minWidth: 260, borderRadius: 2 } } }}
      >
        <Item icon="material-symbols:upload-rounded" label="Upload from computer" sub="PDF, DOCX, XLSX, images" onClick={pickComputer} />
        <Item
          icon="material-symbols:folder-outline-rounded"
          label="Add from project knowledge"
          sub="Files you already added to a project"
          onClick={() => { onClose(); }}
        />
        <Item
          icon="material-symbols:link-rounded"
          label="Add from SharePoint"
          sub="Link a doc or folder"
          onClick={() => { onClose(); }}
        />
        <Item
          icon="material-symbols:photo-camera-outline-rounded"
          label="Screenshot (desktop only)"
          sub="Capture a region of your screen"
          disabled
          onClick={() => { onClose(); }}
        />
      </Menu>
    </>
  );
};

interface ItemProps {
  icon: string;
  label: string;
  sub?: string;
  onClick: () => void;
  disabled?: boolean;
}
const Item = ({ icon, label, sub, onClick, disabled }: ItemProps): JSX.Element => (
  <MenuItem onClick={onClick} disabled={disabled} sx={{ py: 1.25 }}>
    <Stack direction="row" spacing={1.25} sx={{ alignItems: "center", width: "100%" }}>
      <Icon icon={icon} width={20} />
      <Stack spacing={0}>
        <Typography variant="body2" sx={{ fontWeight: 500 }}>
          {label}
        </Typography>
        {sub ? (
          <Typography variant="caption" color="text.secondary">
            {sub}
          </Typography>
        ) : null}
      </Stack>
    </Stack>
  </MenuItem>
);

export default AttachMenu;
