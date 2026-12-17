import { http, HttpResponse } from "msw";
import { apiBase } from "config";
import { buildSearchHits } from "data/search";

const api = (p: string): string => `${apiBase}${p}`;

export const searchHandlers = [
  http.get(api("/search"), ({ request }) => {
    const url = new URL(request.url);
    const q = url.searchParams.get("q") ?? "";
    return HttpResponse.json({ q, hits: buildSearchHits(q) });
  }),
];
