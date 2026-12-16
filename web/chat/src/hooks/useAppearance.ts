import useSWR from "swr";
import { patchAppearance } from "services/api/me";
import type { Appearance } from "services/api/types";

export interface UseAppearanceResult {
  appearance: Appearance | undefined;
  loading: boolean;
  error: unknown;
  update: (patch: Partial<Appearance>) => Promise<void>;
}

export const useAppearance = (): UseAppearanceResult => {
  const { data, error, isLoading, mutate } = useSWR<Appearance, Error>("/me/appearance");
  const update = async (patch: Partial<Appearance>): Promise<void> => {
    const next = await patchAppearance(patch);
    await mutate(next, { revalidate: false });
  };
  return { appearance: data, loading: isLoading, error, update };
};
