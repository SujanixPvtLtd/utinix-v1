import type { UserRef } from "services/api/types";

export const me: UserRef = {
  id: "u1",
  name: "Priya Sen",
  short: "PS",
  email: "priya.sen@utility.example",
  dept: "Billing Operations",
  role: "workspace-admin",
  colorBg: "#CAA174",
  colorFg: "#402C18",
};

export const users: UserRef[] = [
  me,
  { id: "u2", name: "Arjun Kumar", short: "AK", email: "arjun.kumar@utility.example", dept: "IT", role: "org-admin", colorBg: "#4FBAB1", colorFg: "#17403E" },
  { id: "u3", name: "Rina Mondal", short: "RM", email: "rina.mondal@utility.example", dept: "Revenue", role: "member", colorBg: "#BC5252", colorFg: "#FDFBFB" },
  { id: "u4", name: "Sourav Das", short: "SD", email: "sourav.das@utility.example", dept: "Field Operations", role: "member", colorBg: "#DCDADA", colorFg: "#3F3B3B" },
  { id: "u5", name: "Neha Bose", short: "NB", email: "neha.bose@utility.example", dept: "Legal", role: "member", colorBg: "#F1E9DE", colorFg: "#6F4D29" },
  { id: "u6", name: "Imran Sheikh", short: "IS", email: "imran.sheikh@utility.example", dept: "Commercial", role: "member", colorBg: "#BAAF50", colorFg: "#403C17" },
  { id: "u7", name: "Ananya Ghosh", short: "AG", email: "ananya.ghosh@utility.example", dept: "Billing Operations", role: "member", colorBg: "#C97499", colorFg: "#40182A" },
  { id: "u8", name: "Vikram Rao", short: "VR", email: "vikram.rao@utility.example", dept: "Finance", role: "member", colorBg: "#9F6F3C", colorFg: "#F1E9DE" },
  { id: "u9", name: "Meera Pillai", short: "MP", email: "meera.pillai@utility.example", dept: "Customer Care", role: "member", colorBg: "#3A9E96", colorFg: "#DAEDEA" },
  { id: "u10", name: "Tapas Dutta", short: "TD", email: "tapas.dutta@utility.example", dept: "Field Operations", role: "member", colorBg: "#893434", colorFg: "#F3E2E2" },
];

export const userById = (id: string): UserRef | undefined =>
  users.find((u) => u.id === id);
