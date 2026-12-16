import { createContext, useContext, useEffect, useState } from "react";
import type { ReactNode } from "react";
import { useLocation, useNavigate } from "react-router";
import useSWR from "swr";

export interface MeResponse {
  id: string;
  name: string;
  email: string;
  workspaceId: string;
  workspaceName: string;
  roles: string[];
  permissions: string[];
  avatar?: string;
}

export interface AuthWorkspace {
  id: string;
  name: string;
}

interface AuthContextValue {
  me: MeResponse | null;
  user: MeResponse | null;
  loading: boolean;
  workspaces: AuthWorkspace[];
  activeWorkspaceId: string | null;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

const PUBLIC_PATHS = ["/sign-in", "/signed-out"];

export const AuthProvider = ({ children }: { children: ReactNode }): JSX.Element => {
  const location = useLocation();
  const nav = useNavigate();
  const isPublic = PUBLIC_PATHS.some((p) => location.pathname.startsWith(p));
  const { data, error, isLoading, mutate } = useSWR<MeResponse>(
    isPublic ? null : "/me",
    { shouldRetryOnError: false },
  );
  const [bootDone, setBootDone] = useState(false);

  useEffect(() => {
    if (isPublic) {
      setBootDone(true);
      return;
    }
    if (!isLoading) setBootDone(true);
  }, [isLoading, isPublic]);

  useEffect(() => {
    if (!isPublic && error !== undefined && bootDone) {
      nav("/sign-in", { replace: true });
    }
  }, [error, bootDone, isPublic, nav]);

  const signOut = async (): Promise<void> => {
    await fetch("/api/v1/auth/sign-out", { method: "POST", credentials: "include" });
    await mutate(undefined, false);
    nav("/signed-out", { replace: true });
  };

  return (
    <AuthContext.Provider
      value={{
        me: data ?? null,
        user: data ?? null,
        loading: isLoading,
        workspaces: data
          ? [{ id: data.workspaceId, name: data.workspaceName }]
          : [],
        activeWorkspaceId: data?.workspaceId ?? null,
        signOut,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = (): AuthContextValue => {
  const ctx = useContext(AuthContext);
  if (ctx === null) throw new Error("useAuth must be used inside AuthProvider");
  return ctx;
};
