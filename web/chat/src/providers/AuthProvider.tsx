import { createContext, useCallback, useContext, useEffect, useMemo } from "react";
import type { ReactNode } from "react";
import { useLocation, useNavigate } from "react-router";
import useSWR, { mutate as globalMutate } from "swr";
import { axiosInstance } from "services/axios/client";
import type { Me, UserRef, Workspace } from "services/api/types";

interface AuthContextValue {
  me: Me | null;
  user: UserRef | null;
  loading: boolean;
  workspaces: Workspace[];
  activeWorkspaceId: string | null;
  switchWorkspace: (id: string) => Promise<void>;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

const PUBLIC_PATHS = ["/sign-in", "/signed-out"];

export const AuthProvider = ({ children }: { children: ReactNode }): JSX.Element => {
  const location = useLocation();
  const nav = useNavigate();
  const isPublic = PUBLIC_PATHS.some((p) => location.pathname.startsWith(p));
  const { data, error, isLoading, mutate } = useSWR<Me, Error>(isPublic ? null : "/me", {
    shouldRetryOnError: false,
  });

  useEffect(() => {
    if (!isPublic && error !== undefined) {
      void nav("/sign-in", { replace: true });
    }
  }, [error, isPublic, nav]);

  const signOut = useCallback(async (): Promise<void> => {
    await axiosInstance.post("/auth/sign-out");
    await mutate(undefined, false);
    await nav("/signed-out", { replace: true });
  }, [mutate, nav]);

  const switchWorkspace = useCallback(
    async (id: string): Promise<void> => {
      await axiosInstance.post(`/workspaces/${id}:switch`);
      await mutate();
      // Everything keyed by the previous workspace is stale.
      await globalMutate(() => true);
    },
    [mutate],
  );

  const value = useMemo<AuthContextValue>(
    () => ({
      me: data ?? null,
      user: data?.user ?? null,
      loading: isLoading,
      workspaces: data?.workspaces ?? [],
      activeWorkspaceId: data?.activeWorkspaceId ?? data?.workspaces[0]?.id ?? null,
      switchWorkspace,
      signOut,
    }),
    [data, isLoading, switchWorkspace, signOut],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};

export const useAuth = (): AuthContextValue => {
  const ctx = useContext(AuthContext);
  if (ctx === null) throw new Error("useAuth must be used inside AuthProvider");
  return ctx;
};
