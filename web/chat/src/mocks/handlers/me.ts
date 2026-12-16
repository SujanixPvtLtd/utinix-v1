import { http, HttpResponse } from "msw";
import { apiBase } from "config";
import { mockMe, mockWorkspaces, mockCapabilities } from "data/me";

export const meHandlers = [
  http.get(`${apiBase}/me`, () => HttpResponse.json(mockMe)),
  http.get(`${apiBase}/workspaces`, () => HttpResponse.json(mockWorkspaces)),
  http.get(`${apiBase}/me/capabilities`, () => HttpResponse.json(mockCapabilities)),
  http.patch(`${apiBase}/me/appearance`, () => HttpResponse.json({ ok: true })),
  http.post(`${apiBase}/auth/sign-out`, () => HttpResponse.json({ ok: true })),
];
