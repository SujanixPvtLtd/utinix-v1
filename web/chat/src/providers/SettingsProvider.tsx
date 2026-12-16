import { createContext, useCallback, useContext, useMemo, useState } from "react";
import type { ReactNode } from "react";
import { initialConfig } from "config";
import type { AppConfig } from "types/config";

interface SettingsContextValue {
  settings: AppConfig;
  config: AppConfig;
  update: (patch: Partial<AppConfig>) => void;
  setConfig: (patch: Partial<AppConfig>) => void;
  reset: () => void;
}

const SettingsContext = createContext<SettingsContextValue | null>(null);

export const SettingsProvider = ({ children }: { children: ReactNode }): JSX.Element => {
  const [settings, setSettings] = useState<AppConfig>(initialConfig);

  const update = useCallback((patch: Partial<AppConfig>) => {
    setSettings((prev) => ({ ...prev, ...patch }));
    // In real wiring, persist to /me/appearance via useAppStorage hook.
    void fetch("/api/v1/me/appearance", {
      method: "PATCH",
      credentials: "include",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(patch),
    }).catch(() => undefined);
  }, []);

  const reset = useCallback(() => setSettings(initialConfig), []);

  const value = useMemo(
    () => ({ settings, config: settings, update, setConfig: update, reset }),
    [settings, update, reset],
  );
  return <SettingsContext.Provider value={value}>{children}</SettingsContext.Provider>;
};

export const useSettings = (): SettingsContextValue => {
  const ctx = useContext(SettingsContext);
  if (ctx === null) throw new Error("useSettings must be used inside SettingsProvider");
  return ctx;
};
