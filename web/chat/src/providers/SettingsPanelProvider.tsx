import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from "react";

interface SettingsPanelCtx {
  open: boolean;
  onOpen: () => void;
  onClose: () => void;
  toggle: () => void;
}

const Ctx = createContext<SettingsPanelCtx | null>(null);

const SettingsPanelProvider = ({ children }: { children: ReactNode }): JSX.Element => {
  const [open, setOpen] = useState(false);
  const onOpen = useCallback(() => { setOpen(true); }, []);
  const onClose = useCallback(() => { setOpen(false); }, []);
  const toggle = useCallback(() => { setOpen((v) => !v); }, []);
  const value = useMemo<SettingsPanelCtx>(() => ({ open, onOpen, onClose, toggle }), [
    open,
    onOpen,
    onClose,
    toggle,
  ]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
};

export default SettingsPanelProvider;

export const useSettingsPanel = (): SettingsPanelCtx => {
  const v = useContext(Ctx);
  if (!v) throw new Error("useSettingsPanel must be used within SettingsPanelProvider");
  return v;
};
