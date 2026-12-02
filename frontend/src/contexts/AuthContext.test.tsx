import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { MemoryRouter, Route, Routes, useLocation } from "react-router-dom";
import { AuthProvider, useAuth } from "./AuthContext";
import { GuestRoute, ProtectedRoute } from "@/components/auth/RouteGuards";
import { AuthPage } from "@/pages/AuthPlaceholder";
import { ApiError } from "@/services/apiClient";

const authMocks = vi.hoisted(() => ({
  getCurrentUser: vi.fn(),
  login: vi.fn(),
  register: vi.fn(),
  logout: vi.fn(),
  getCsrfToken: vi.fn(),
  refresh: vi.fn(),
}));

vi.mock("@/services/authService", () => ({ authService: authMocks }));

const existingUser = {
  id: "farmer-1",
  full_name: "Jyoti Farmer",
  email: "farmer@example.com",
  created_at: "2026-01-01T00:00:00Z",
};

function renderAuthRoute(initialEntry: string | { pathname: string; state?: unknown }) {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const view = render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter initialEntries={[initialEntry]}>
        <AuthProvider>
          <Routes>
            <Route
              path="/login"
              element={
                <GuestRoute>
                  <AuthPage mode="login" />
                </GuestRoute>
              }
            />
            <Route
              path="/register"
              element={
                <GuestRoute>
                  <AuthPage mode="register" />
                </GuestRoute>
              }
            />
            <Route
              path="/dashboard"
              element={
                <ProtectedRoute>
                  <p>Farmer dashboard</p>
                </ProtectedRoute>
              }
            />
            <Route
              path="/simulation-lab"
              element={
                <ProtectedRoute>
                  <p>Farmer simulation</p>
                </ProtectedRoute>
              }
            />
            <Route
              path="/impact"
              element={
                <ProtectedRoute>
                  <p>Impact examples</p>
                </ProtectedRoute>
              }
            />
          </Routes>
        </AuthProvider>
      </MemoryRouter>
    </QueryClientProvider>,
  );
  return { ...view, queryClient };
}

function LocationProbe() {
  const location = useLocation();
  const state = location.state as {
    from?: { pathname?: string; search?: string; hash?: string };
  } | null;
  const from = state?.from;
  return (
    <p>
      return-to:{from?.pathname}
      {from?.search}
      {from?.hash}
    </p>
  );
}

function AuthStateHarness() {
  const { user, status, login, logout } = useAuth();
  async function signOut() {
    try {
      await logout();
    } catch {
      // The provider still clears local identity when the server cannot respond.
    }
  }
  return (
    <div>
      <p data-testid="auth-status">{status}</p>
      <p data-testid="auth-user">{user?.email ?? "no user"}</p>
      <button onClick={() => void login({ email: "other@example.com", password: "password" })}>
        Switch farmer
      </button>
      <button onClick={() => void signOut()}>Sign out</button>
    </div>
  );
}

describe("frontend authentication flows", () => {
  beforeEach(() => {
    authMocks.getCurrentUser.mockReset().mockResolvedValue(null);
    authMocks.login.mockReset();
    authMocks.register.mockReset();
    authMocks.logout.mockReset().mockResolvedValue(undefined);
    authMocks.getCsrfToken.mockReset();
    authMocks.refresh.mockReset();
  });

  it("restores the safe user profile on startup", async () => {
    authMocks.getCurrentUser.mockResolvedValue(existingUser);
    render(
      <QueryClientProvider client={new QueryClient()}>
        <MemoryRouter>
          <AuthProvider>
            <AuthStateHarness />
          </AuthProvider>
        </MemoryRouter>
      </QueryClientProvider>,
    );

    expect(await screen.findByTestId("auth-status")).toHaveTextContent("authenticated");
    expect(screen.getByTestId("auth-user")).toHaveTextContent(existingUser.email);
    expect(authMocks.getCurrentUser).toHaveBeenCalledTimes(1);
  });

  it("redirects protected routes to login and preserves the requested destination", async () => {
    render(
      <QueryClientProvider client={new QueryClient()}>
        <MemoryRouter initialEntries={["/impact?view=sample#chart"]}>
          <AuthProvider>
            <Routes>
              <Route
                path="/impact"
                element={
                  <ProtectedRoute>
                    <p>Impact</p>
                  </ProtectedRoute>
                }
              />
              <Route
                path="/login"
                element={
                  <>
                    <p>Login destination</p>
                    <LocationProbe />
                  </>
                }
              />
            </Routes>
          </AuthProvider>
        </MemoryRouter>
      </QueryClientProvider>,
    );

    expect(await screen.findByText("Login destination")).toBeTruthy();
    expect(screen.getByText("return-to:/impact?view=sample#chart")).toBeTruthy();
  });

  it("logs in and restores the protected return path", async () => {
    authMocks.login.mockResolvedValue(existingUser);
    const user = userEvent.setup();
    renderAuthRoute({
      pathname: "/login",
      state: { from: { pathname: "/simulation-lab", search: "?case=1" } },
    });

    await user.type(await screen.findByLabelText("Email"), existingUser.email);
    await user.type(screen.getByLabelText("Password"), "correct-password");
    await user.click(screen.getByRole("button", { name: "Log in" }));

    expect(await screen.findByText("Farmer simulation")).toBeTruthy();
    expect(authMocks.login).toHaveBeenCalledWith({
      email: existingUser.email,
      password: "correct-password",
    });
  });

  it("shows a generic failed-login message", async () => {
    authMocks.login.mockRejectedValue(new ApiError(401, "Email or password is incorrect"));
    const user = userEvent.setup();
    renderAuthRoute("/login");

    await user.type(await screen.findByLabelText("Email"), "unknown@example.com");
    await user.type(screen.getByLabelText("Password"), "wrong-password");
    await user.click(screen.getByRole("button", { name: "Log in" }));

    expect(await screen.findByRole("alert")).toHaveTextContent("Email or password is incorrect.");
    expect(screen.queryByText(/email does not exist/i)).toBeNull();
  });

  it("registers and treats the backend-created session as authenticated", async () => {
    authMocks.register.mockResolvedValue({ ...existingUser, full_name: "New Farmer" });
    const user = userEvent.setup();
    renderAuthRoute("/register");

    await user.type(await screen.findByLabelText("Full name"), "New Farmer");
    await user.type(screen.getByLabelText("Email"), "new@example.com");
    await user.type(screen.getByLabelText("Password"), "new-farmer-password");
    await user.type(screen.getByLabelText("Confirm password"), "new-farmer-password");
    await user.click(screen.getByRole("button", { name: "Create account" }));

    expect(await screen.findByText("Farmer dashboard")).toBeTruthy();
    expect(authMocks.register).toHaveBeenCalledWith({
      full_name: "New Farmer",
      email: "new@example.com",
      password: "new-farmer-password",
    });
  });

  it("validates confirmation and shows duplicate-email registration errors", async () => {
    const user = userEvent.setup();
    renderAuthRoute("/register");

    await user.type(await screen.findByLabelText("Full name"), "New Farmer");
    await user.type(screen.getByLabelText("Email"), "new@example.com");
    await user.type(screen.getByLabelText("Password"), "new-farmer-password");
    await user.type(screen.getByLabelText("Confirm password"), "different-farmer-password");
    await user.click(screen.getByRole("button", { name: "Create account" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("The passwords do not match.");
    expect(authMocks.register).not.toHaveBeenCalled();

    await user.clear(screen.getByLabelText("Confirm password"));
    await user.type(screen.getByLabelText("Confirm password"), "new-farmer-password");
    authMocks.register.mockRejectedValue(
      new ApiError(409, "An account with this email already exists"),
    );
    await user.click(screen.getByRole("button", { name: "Create account" }));
    await waitFor(() =>
      expect(screen.getByRole("alert")).toHaveTextContent(
        "An account with this email already exists",
      ),
    );
  });

  it("clears private query data on identity change and logout", async () => {
    authMocks.getCurrentUser.mockResolvedValue(existingUser);
    authMocks.login.mockResolvedValue({
      ...existingUser,
      id: "farmer-2",
      email: "other@example.com",
    });
    authMocks.logout.mockRejectedValue(new Error("network unavailable"));
    const user = userEvent.setup();
    const queryClient = new QueryClient();
    render(
      <QueryClientProvider client={queryClient}>
        <MemoryRouter>
          <AuthProvider>
            <AuthStateHarness />
          </AuthProvider>
        </MemoryRouter>
      </QueryClientProvider>,
    );

    expect(await screen.findByTestId("auth-user")).toHaveTextContent(existingUser.email);
    queryClient.setQueryData(["private", "farmer-1"], "cached farmer data");
    await user.click(screen.getByRole("button", { name: "Switch farmer" }));
    await waitFor(() =>
      expect(screen.getByTestId("auth-user")).toHaveTextContent("other@example.com"),
    );
    expect(queryClient.getQueryCache().getAll()).toHaveLength(0);

    queryClient.setQueryData(["private", "farmer-2"], "cached farmer data");
    await user.click(screen.getByRole("button", { name: "Sign out" }));
    await waitFor(() => expect(screen.getByTestId("auth-user")).toHaveTextContent("no user"));
    expect(queryClient.getQueryCache().getAll()).toHaveLength(0);
  });
});
