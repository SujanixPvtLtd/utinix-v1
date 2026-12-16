import useSWR from "swr";
import type { Me } from "services/api/types";

export interface UseMeResult {
  me: Me | undefined;
  loading: boolean;
  error: unknown;
  refetch: () => Promise<Me | undefined>;
}

export const useMe = (): UseMeResult => {
  const { data, error, isLoading, mutate } = useSWR<Me, Error>("/me");
  return {
    me: data,
    loading: isLoading,
    error,
    refetch: async () => mutate(),
  };
};
