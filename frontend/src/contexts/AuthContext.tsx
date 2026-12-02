import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { useQueryClient } from "@tanstack/react-query";
import { AUTH_SESSION_EXPIRED_EVENT, type ApiError } from "@/services/apiClient";
import {
  authService,
  type AuthUser,
  type LoginPayload,
  type RegistrationPayload,
} from "@/services/authService";

export type AuthStatus = "loading" | "authenticated" | "unauthenticated";

interface AuthContextValue {
  user: AuthUser | null;
  status: AuthStatus;
  isLoading: boolean;
  isAuthenticated: boolean;
  login: (payload: LoginPayload) => Promise<AuthUser>;
  register: (payload: RegistrationPayload) => Promise<AuthUser>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient();
  const [user, setUser] = useState<AuthUser | null>(null);
  const [status, setStatus] = useState<AuthStatus>("loading");
  const userRef = useRef<AuthUser | null>(null);
  const restorePromise = useRef<Promise<AuthUser | null> | null>(null);
  const generation = useRef(0);

  const commitUser = useCallback(
    (nextUser: AuthUser | null) => {
      if (userRef.current?.id !== nextUser?.id) queryClient.clear();
      userRef.current = nextUser;
      setUser(nextUser);
      setStatus(nextUser ? "authenticated" : "unauthenticated");
    },
    [queryClient],
  );

  useEffect(() => {
    let active = true;
    const requestGeneration = generation.current;

    const onSessionExpired = () => {
      generation.current += 1;
      queryClient.clear();
      commitUser(null);
    };
    window.addEventListener(AUTH_SESSION_EXPIRED_EVENT, onSessionExpired);

    // Keep one startup request across React StrictMode's development effect replay.
    restorePromise.current ??= authService.getCurrentUser().catch((error: unknown) => {
      const statusCode = (error as ApiError | null)?.status;
      if (statusCode !== 401) console.warn("Unable to restore HarvestFlow session.");
      return null;
    });

    void restorePromise.current.then((restoredUser) => {
      if (active && requestGeneration === generation.current) commitUser(restoredUser);
    });

    return () => {
      active = false;
      window.removeEventListener(AUTH_SESSION_EXPIRED_EVENT, onSessionExpired);
    };
  }, [commitUser, queryClient]);

  const login = useCallback(
    async (payload: LoginPayload) => {
      const signedInUser = await authService.login(payload);
      generation.current += 1;
      commitUser(signedInUser);
      return signedInUser;
    },
    [commitUser],
  );

  const register = useCallback(
    async (payload: RegistrationPayload) => {
      const newUser = await authService.register(payload);
      generation.current += 1;
      commitUser(newUser);
      return newUser;
    },
    [commitUser],
  );

  const logout = useCallback(async () => {
    generation.current += 1;
    try {
      await authService.logout();
    } finally {
      // A network failure must not leave a stale identity visible in the UI.
      queryClient.clear();
      commitUser(null);
      restorePromise.current = Promise.resolve(null);
    }
  }, [commitUser, queryClient]);

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      status,
      isLoading: status === "loading",
      isAuthenticated: status === "authenticated",
      login,
      register,
      logout,
    }),
    [user, status, login, register, logout],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);
  if (!context) throw new Error("useAuth must be used inside AuthProvider");
  return context;
}
