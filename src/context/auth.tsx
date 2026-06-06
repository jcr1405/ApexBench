// auth.tsx — Auth context for ApexBench.
// Reads session from the server on mount, provides login/logout/register actions.

import {
  createContext,
  useContext,
  useState,
  useEffect,
  useCallback,
  type ReactNode,
} from "react";
import { getMe } from "@/lib/api/auth.functions";
import { loginUser, logoutUser, registerUser } from "@/lib/api/auth.functions";

// ─── Types ────────────────────────────────────────────────────────────────────

export type AuthUser = { username: string };

type AuthState =
  | { status: "loading" }
  | { status: "unauthenticated" }
  | { status: "authenticated"; user: AuthUser };

type AuthContextValue = {
  state: AuthState;
  user: AuthUser | null;
  isLoading: boolean;
  login: (username: string, password: string) => Promise<{ ok: boolean; error?: string }>;
  register: (username: string, password: string) => Promise<{ ok: boolean; error?: string }>;
  logout: () => Promise<void>;
  refresh: () => Promise<void>;
};

// ─── Context ──────────────────────────────────────────────────────────────────

const AuthContext = createContext<AuthContextValue | null>(null);

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used within <AuthProvider>");
  return ctx;
}

// ─── Provider ────────────────────────────────────────────────────────────────

export function AuthProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<AuthState>({ status: "unauthenticated" });
  const [mounted, setMounted] = useState(false);

  const refresh = useCallback(async () => {
    try {
      const me = await getMe();
      if (me) {
        setState({ status: "authenticated", user: { username: me.username } });
      } else {
        setState({ status: "unauthenticated" });
      }
    } catch {
      setState({ status: "unauthenticated" });
    }
  }, []);

  useEffect(() => {
    // Only run auth check client-side after hydration is complete.
    // This ensures server HTML and first client render are identical
    // (both see status: "unauthenticated"), preventing React error #418.
    setMounted(true);
    refresh();
  }, [refresh]);

  const login = useCallback(
    async (username: string, password: string): Promise<{ ok: boolean; error?: string }> => {
      const res = await loginUser({ data: { username, password } });
      if (res.ok) {
        setState({ status: "authenticated", user: { username: res.username } });
        return { ok: true };
      }
      return { ok: false, error: res.error };
    },
    [],
  );

  const register = useCallback(
    async (username: string, password: string): Promise<{ ok: boolean; error?: string }> => {
      const res = await registerUser({ data: { username, password } });
      if (res.ok) {
        setState({ status: "authenticated", user: { username: res.username } });
        return { ok: true };
      }
      return { ok: false, error: res.error };
    },
    [],
  );

  const logout = useCallback(async () => {
    await logoutUser();
    setState({ status: "unauthenticated" });
  }, []);

  const user = state.status === "authenticated" ? state.user : null;
  // Show loading only after mount (client-side) to avoid SSR mismatch.
  const isLoading = mounted && state.status === "loading";

  return (
    <AuthContext.Provider value={{ state, user, isLoading, login, register, logout, refresh }}>
      {children}
    </AuthContext.Provider>
  );
}
