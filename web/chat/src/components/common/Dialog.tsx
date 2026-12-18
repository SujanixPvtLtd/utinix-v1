import { Box, Dialog as MuiDialog, IconButton, Typography } from "@mui/material";
import { Icon } from "@iconify/react";
import { useId, type ReactNode } from "react";

interface Props {
  open: boolean;
  onClose: () => void;
  title: string;
  /** Muted lead paragraph, shown at the top of the body as in the mockup. */
  subtitle?: ReactNode;
  /** sm = 540 px (mockup `.modal`), lg = 760 px (mockup `.modal.w`). */
  width?: "sm" | "md" | "lg";
  actions?: ReactNode;
  children: ReactNode;
  disableBackdropClose?: boolean;
}

const widthMap = { sm: 540, md: 540, lg: 760 } as const;

/**
 * The mockup's look for every field and button inside a dialog (app.css `.fld`, `.inp`, `.btn`):
 * labels sit above the box, inputs are 40 px tall, buttons are 38 px with an 8 px radius.
 */
const contentSx = {
  "& .MuiFormControl-root:has(> .MuiInputLabel-root)": { display: "flex", flexDirection: "column", gap: "6px" },
  "& .MuiInputLabel-root": { position: "static", transform: "none", maxWidth: "none" },
  "& .MuiFormLabel-root": {
    fontSize: 13,
    fontWeight: 600,
    lineHeight: 1.5,
    color: "var(--color-text)",
    "&.Mui-focused, &.Mui-error": { color: "var(--color-text)" },
    "& .MuiFormLabel-asterisk": { display: "none" },
  },
  "& .MuiInputBase-input::placeholder": { color: "var(--color-text3)", opacity: 1 },
  "& label[data-shrink=false] + .MuiInputBase-formControl .MuiInputBase-input::placeholder": { opacity: "1 !important" },
  "& .MuiOutlinedInput-root": { borderRadius: "8px", fontSize: 14, bgcolor: "var(--color-surface)" },
  "& .MuiOutlinedInput-root:not(.MuiInputBase-multiline):not(.MuiAutocomplete-inputRoot)": { minHeight: 40 },
  "& .MuiOutlinedInput-root.MuiInputBase-multiline": { p: "10px 12px", lineHeight: 1.5 },
  "& .MuiOutlinedInput-root:not(.MuiInputBase-multiline) .MuiOutlinedInput-input": { py: "8.5px", px: "12px" },
  "& .MuiInputBase-multiline .MuiOutlinedInput-input": { p: 0 },
  "& .MuiFormControlLabel-root": { m: 0, gap: "10px" },
  "& .MuiFormControlLabel-root .MuiRadio-root, & .MuiFormControlLabel-root .MuiCheckbox-root": { p: 0 },
  "& .MuiRadioGroup-root": { gap: "6px" },
  "& .MuiOutlinedInput-notchedOutline": { top: 0, borderColor: "var(--color-line2)", "& legend": { display: "none" } },
  "& .MuiOutlinedInput-root.Mui-focused .MuiOutlinedInput-notchedOutline": { borderWidth: 1, borderColor: "var(--color-primary)" },
  "& .MuiPickersOutlinedInput-root": { height: 40, borderRadius: "8px", fontSize: 14, px: "12px", bgcolor: "var(--color-surface)" },
  "& .MuiPickersSectionList-root": { py: "8.5px" },
  "& .MuiPickersOutlinedInput-notchedOutline": { top: 0, borderColor: "var(--color-line2)", "& legend": { display: "none" } },
  "& .MuiPickersOutlinedInput-root.Mui-focused .MuiPickersOutlinedInput-notchedOutline": { borderWidth: 1, borderColor: "var(--color-primary)" },
  "& .MuiPickersInputBase-root .MuiIconButton-root": { p: "4px", "& svg": { fontSize: 18 } },
  "& .MuiFormHelperText-root": { mx: 0, fontSize: 12.5 },
  "& .MuiFormControlLabel-label": { fontSize: 13 },
} as const;

const buttonSx = {
  "& .MuiButton-root": {
    height: 38,
    px: "14px",
    py: 0,
    borderRadius: "8px",
    fontSize: 14,
    fontWeight: 500,
    textTransform: "none",
    whiteSpace: "nowrap",
    gap: "6px",
  },
  "& .MuiButton-text, & .MuiButton-outlined": {
    border: "1px solid var(--color-line)",
    bgcolor: "var(--color-bg)",
    color: "var(--color-text)",
    "&:hover": { bgcolor: "var(--color-bg2)", borderWidth: 1 },
  },
  "& .MuiButton-contained.MuiButton-colorPrimary": { bgcolor: "var(--color-primary)", color: "var(--color-on-primary)", "&:hover": { bgcolor: "var(--color-primary-d)" } },
  "& .MuiButton-contained.MuiButton-colorError": { bgcolor: "#9F3C67", color: "#fff", "&:hover": { bgcolor: "#9F3C67" } },
  "& .MuiButton-root.Mui-disabled": { opacity: 0.5 },
  "& .MuiButton-contained.MuiButton-colorPrimary.Mui-disabled": { bgcolor: "var(--color-primary)", color: "var(--color-on-primary)" },
} as const;

const Dialog = ({ open, onClose, title, subtitle, width = "sm", actions, children, disableBackdropClose }: Props): JSX.Element => {
  const titleId = useId();
  return (
    <MuiDialog
      open={open}
      onClose={disableBackdropClose ? undefined : onClose}
      aria-labelledby={titleId}
      slotProps={{
        backdrop: { sx: { bgcolor: "var(--scrim)" } },
        // As in the mockup, the first field takes focus unless a child already asked for it.
        transition: {
          onEntered: (node: HTMLElement) => {
            const active = document.activeElement;
            if (active instanceof HTMLElement && node.contains(active) && active.matches("input, textarea, [role=combobox]")) return;
            node.querySelector<HTMLElement>(".MuiDialog-paper :is(input, textarea):not([type=hidden]):not([type=file]):not([readonly]):not([aria-hidden])")?.focus();
          },
        },
        container: { sx: { alignItems: "flex-start", pt: "9vh", px: 2, pb: 2 } },
        paper: {
          sx: {
            width: widthMap[width],
            maxWidth: "100%",
            maxHeight: "calc(100% - 9vh - 16px)",
            m: 0,
            borderRadius: "18px",
            bgcolor: "var(--color-surface)",
            backgroundImage: "none",
            boxShadow: "var(--shadow-4)",
            ...buttonSx,
          },
        },
      }}
    >
      <Box sx={{ display: "flex", alignItems: "center", gap: "10px", p: "20px 22px 6px" }}>
        <Typography id={titleId} component="h2" sx={{ flex: 1, fontSize: 19, fontWeight: 700, lineHeight: 1.3 }}>
          {title}
        </Typography>
        <IconButton
          onClick={onClose}
          aria-label="Close"
          sx={{ width: 34, height: 34, borderRadius: "8px", color: "var(--color-text2)", "&:hover": { bgcolor: "var(--color-bg2)", color: "var(--color-text)" } }}
        >
          <Icon icon="material-symbols:close-rounded" width={20} />
        </IconButton>
      </Box>
      <Box sx={{ p: "12px 22px 8px", display: "flex", flexDirection: "column", gap: 2, overflowY: "auto", ...contentSx }}>
        {subtitle !== undefined ? (
          <Typography sx={{ m: 0, fontSize: 15, color: "var(--color-text2)" }}>{subtitle}</Typography>
        ) : null}
        {children}
      </Box>
      {actions ? (
        <Box sx={{ display: "flex", justifyContent: "flex-end", gap: 1, p: "14px 22px 20px" }}>{actions}</Box>
      ) : null}
    </MuiDialog>
  );
};

export default Dialog;
