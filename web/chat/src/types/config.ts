// UI preferences surfaced in the settings panel. Mirrored on the server via /me/appearance.
export type ThemePreset = "light" | "dark" | "system";
export type NavigationMenuType = "sidenav" | "topnav";
export type SidenavType = "default" | "slim";

export interface AppConfig {
  themePreset: ThemePreset;
  fontFamily: string;
  fontSize: number;
  textDirection: "ltr" | "rtl";
  locale: string;
  navigationMenuType: NavigationMenuType;
  sidenavType: SidenavType;
  sidenavCollapsed: boolean;
  enterToSend: boolean;
  showThinkingByDefault: boolean;
}
