// React Query bindings for endpoints declared with defineEndpoint.
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { QueryParams } from "./client";
import { callEndpoint, type Endpoint } from "./endpoint";

/** GET an endpoint. Captures the ETag response header so subsequent updates can send If-Match. */
export function useApiQuery<R, P extends Record<string, string>>(ep: Endpoint<R, undefined, P>, params?: P, query?: QueryParams) {
  return useQuery({
    queryKey: [ep.id, params ?? {}, query ?? {}],
    queryFn: () => callEndpoint(ep, { ...(params ? { params } : {}), ...(query ? { query } : {}), captureEtag: true }),
  });
}

/** PATCH, POST, PUT or DELETE an endpoint. Sends If-Match from the cached ETag on PATCH/PUT/DELETE. */
export function useApiMutation<R, B, P extends Record<string, string>>(ep: Endpoint<R, B, P>, params?: P) {
  const client = useQueryClient();
  const section = ep.id.split(".")[0] ?? "";
  return useMutation({
    mutationKey: [ep.id, params ?? {}],
    mutationFn: (body: B) => callEndpoint(ep, { ...(params ? { params } : {}), body, useEtag: true }),
    onSuccess: () => client.invalidateQueries({ predicate: (q) => String(q.queryKey[0]).startsWith(`${section}.`) }),
  });
}
