import { me } from "./users";
import { workspaces, workspaceState } from "./workspaces";
import { memory } from "./memory";
import { styles } from "./styles";
import { savedPrompts } from "./prompts";
import type {
  Appearance,
  Me,
  Memory,
  Profile,
  SavedPrompt,
  Style,
  Usage,
} from "services/api/types";

export const buildMe = (): Me => ({
  user: me,
  workspaces,
  activeWorkspaceId: workspaceState.activeId,
  defaults: { modelId: "reason", styleId: settingsStore.defaultStyleId },
  usage: settingsStore.usage,
  flags: {},
});

export interface NotifPref {
  event: string;
  label: string;
  channels: { inApp: boolean; email: boolean; teams: boolean; sms: boolean };
}

// Mutable per-session settings state served by the /me/* handlers (never browser storage, I-3).
export const settingsStore: {
  appearance: Appearance;
  profile: Profile;
  usage: Usage;
  memory: Memory[];
  styles: Style[];
  defaultStyleId: string;
  prompts: SavedPrompt[];
  notifPrefs: NotifPref[];
  memoryOn: boolean;
  pastChats: boolean;
  archiveDays: number;
  neverArchiveStarred: boolean;
  helpImprove: boolean;
  desktop: { launchAtSignIn: boolean; tray: boolean; localFolders: boolean };
} = {
  appearance: {
    themePreset: "light",
    sidenavCollapsed: false,
    fontFamily: "Noto Sans",
    fontSize: 15,
    enterToSend: true,
    showThinkingByDefault: false,
  },
  profile: {
    nickname: "Priya",
    dept: "Billing Operations",
    lang: "en-IN",
    context:
      "I manage monthly billing exceptions and report to the DGM (Commercial). I prefer short answers with a table and a one-line takeaway.",
  },
  usage: {
    messages: { used: 642, limit: 1500 },
    research: { used: 9, limit: 20 },
    files: { used: 38, limit: 200 },
    topAssistantId: "Regulatory Library",
  },
  memory: [...memory],
  styles: [...styles],
  defaultStyleId: "normal",
  prompts: [...savedPrompts],
  notifPrefs: [
    { event: "response.done", label: "Response finished while you were away", channels: { inApp: true, email: false, teams: false, sms: false } },
    { event: "scheduled.ran", label: "Scheduled task finished", channels: { inApp: true, email: true, teams: true, sms: false } },
    { event: "share.received", label: "Someone shared a chat, project or artifact", channels: { inApp: true, email: true, teams: false, sms: false } },
    { event: "comment.added", label: "Comment on your artifact", channels: { inApp: true, email: false, teams: false, sms: false } },
    { event: "connector.attention", label: "Connector needs attention", channels: { inApp: true, email: true, teams: false, sms: false } },
  ],
  memoryOn: true,
  pastChats: true,
  archiveDays: 90,
  neverArchiveStarred: true,
  helpImprove: true,
  desktop: { launchAtSignIn: true, tray: true, localFolders: false },
};
