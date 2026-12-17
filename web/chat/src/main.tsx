import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { RouterProvider } from "react-router";
import { SWRConfig } from "swr";
import "@utinix/design/tokens.css";
import "./index.css";
import { swrConfig } from "services/swr/fetcher";
import { SettingsProvider } from "providers/SettingsProvider";
import { ThemeProvider } from "providers/ThemeProvider";
import { LocalizationProvider } from "providers/LocalizationProvider";
import { NotistackProvider } from "providers/NotistackProvider";
import SettingsPanelProvider from "providers/SettingsPanelProvider";
import ChatProvider from "providers/ChatProvider";
import { router } from "routes/router";
import { startMockWorker } from "./mocks/start";

const boot = async (): Promise<void> => {
  await startMockWorker();

  const el = document.getElementById("root");
  if (el === null) throw new Error("#root not found");

  createRoot(el).render(
    <StrictMode>
      <SWRConfig value={swrConfig}>
        <SettingsProvider>
          <ThemeProvider>
            <LocalizationProvider>
              <NotistackProvider>
                <SettingsPanelProvider>
                  <ChatProvider>
                    <RouterProvider router={router} />
                  </ChatProvider>
                </SettingsPanelProvider>
              </NotistackProvider>
            </LocalizationProvider>
          </ThemeProvider>
        </SettingsProvider>
      </SWRConfig>
    </StrictMode>,
  );
};

void boot();
