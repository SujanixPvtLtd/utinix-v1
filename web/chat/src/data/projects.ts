export interface MockProjectMember {
  id: string;
  name: string;
  avatarUrl?: string;
  role?: "owner" | "editor" | "chatter";
}

export interface MockProject {
  id: string;
  name: string;
  owner: string;
  role: string;
  membersPct: number;
  memberCount: number;
  members: MockProjectMember[];
  knowledgeCount: number;
  chats: number;
  updatedAt: string;
  sensitivity: "internal" | "restricted";
}

export const mockProjects: MockProject[] = [
  {
    id: "p_feeder_q",
    name: "Urban Feeder Quality",
    owner: "Priya N",
    role: "owner",
    membersPct: 68,
    memberCount: 9,
    members: [
      { id: "u1", name: "Priya N" },
      { id: "u2", name: "Rahim S" },
    ],
    knowledgeCount: 12,
    chats: 7,
    updatedAt: "2026-12-14",
    sensitivity: "internal",
  },
  {
    id: "p_tariff",
    name: "Tariff Advisory 2026",
    owner: "Rahim S",
    role: "editor",
    membersPct: 55,
    memberCount: 6,
    members: [
      { id: "u2", name: "Rahim S" },
      { id: "u3", name: "Ananya K" },
    ],
    knowledgeCount: 18,
    chats: 11,
    updatedAt: "2026-12-12",
    sensitivity: "restricted",
  },
  {
    id: "p_fieldops",
    name: "Field Ops Digest",
    owner: "You",
    role: "owner",
    membersPct: 22,
    memberCount: 4,
    members: [
      { id: "u1", name: "You" },
    ],
    knowledgeCount: 5,
    chats: 3,
    updatedAt: "2026-12-11",
    sensitivity: "internal",
  },
];

export const projects = mockProjects;
export const projectSummaries = mockProjects;
export const projectById = (id: string): MockProject | undefined =>
  mockProjects.find((p) => p.id === id);
