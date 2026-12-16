import type { Banner } from "services/api/types";

export const banners: Banner[] = [
  {
    id: "b1",
    tone: "info",
    text: "Maintenance: Utinix AI will be unavailable Sat 13 Dec, 10 pm – 12 am for an upgrade.",
  },
  {
    id: "b2",
    tone: "warn",
    text: "SAP IS-U sign-in expired. Reconnect to use it in chats.",
    actionHref: "/connectors/sap",
    actionLabel: "Reconnect",
  },
];
