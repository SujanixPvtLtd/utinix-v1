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
    text: "SAP IS-U needs to be reconnected. Your sign-in expired. Reconnect so answers can use consumer and billing documents.",
    actionHref: "/connectors",
    actionLabel: "Reconnect",
  },
];
