import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import type { ReactNode } from "react";
import useSWR from "swr";
import { initialConfig, mockEnabled } from "config";
import { patchAppearance } from "services/api/me";
import type { Appearance } from "services/api/types";
import type { AppConfig } from "types/config";

interface SettingsContextValue {
  settings: AppConfig;
  config: AppConfig;
  update: (patch: Partial<AppConfig>) => void;
  setConfig: (patch: Partial<AppConfig>) => void;
  reset: () => void;
}

const SettingsContext = createContext<SettingsContextValue | null>(null);

// Appearance is stored server-side (PATCH /me/appearance), never in browser storage (I-3).
export const SettingsProvider = ({ children }: { children: ReactNode }): JSX.Element => {
  const [settings, setSettings] = useState<AppConfig>(initialConfig);
  const hydrated = useRef(false);
  const { data: remote, mutate } = useSWR<Appearance>(
    // No /me/appearance route in P0: the real build keeps the defaults instead of a 404 per page.
    mockEnabled ? "/me/appearance" : null,
    { shouldRetryOnError: false },
  );

  useEffect(() => {
    if (remote === undefined || hydrated.current) return;
    hydrated.current = true;
    setSettings((prev) => ({ ...prev, ...remote }));
  }, [remote]);

  const update = useCallback(
    (patch: Partial<AppConfig>) => {
      let before: AppConfig = initialConfig;
      setSettings((prev) => {
        before = prev;
        return { ...prev, ...patch };
      });
      void patchAppearance(patch as Partial<Appearance>)
        .then((next) => mutate(next, { revalidate: false }))
        .catch(() => {
          setSettings(before);
        });
    },
    [mutate],
  );

  const reset = useCallback(() => {
    setSettings(initialConfig);
  }, []);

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
