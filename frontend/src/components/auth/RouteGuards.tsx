import { Navigate, useLocation, type Location } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";

type ReturnLocation = Pick<Location, "pathname" | "search" | "hash">;

export function resolveReturnLocation(value: unknown): ReturnLocation {
  const candidate = value as Partial<ReturnLocation> | null;
  const pathname = candidate?.pathname;
  const search = candidate?.search;
  const hash = candidate?.hash;
  if (
    typeof pathname !== "string" ||
    !pathname.startsWith("/") ||
    pathname.startsWith("//") ||
    pathname === "/login" ||
    pathname === "/register"
  ) {
    return { pathname: "/dashboard", search: "", hash: "" };
  }
  return {
    pathname,
    search: typeof search === "string" ? search : "",
    hash: typeof hash === "string" ? hash : "",
  };
}

export function AuthLoading() {
  return (
    <main className="flex min-h-screen items-center justify-center bg-background px-4 text-foreground">
      <p role="status" aria-label="Checking your session" className="text-sm text-muted-foreground">
        Checking your session…
      </p>
    </main>
  );
}

export function ProtectedRoute({ children }: { children: React.ReactNode }) {
  const { status } = useAuth();
  const location = useLocation();
  if (status === "loading") return <AuthLoading />;
  if (status === "unauthenticated") {
    const from = {
      pathname: location.pathname,
      search: location.search,
      hash: location.hash,
    };
    return <Navigate to="/login" state={{ from }} replace />;
  }
  return children;
}

export function GuestRoute({ children }: { children: React.ReactNode }) {
  const { status } = useAuth();
  const location = useLocation();
  if (status === "loading") return <AuthLoading />;
  if (status === "authenticated") {
    const state = location.state as { from?: unknown } | null;
    return <Navigate to={resolveReturnLocation(state?.from)} replace />;
  }
  return children;
}
