import { beforeEach, describe, expect, it, vi } from "vitest";

const fetchMock = vi.fn<typeof fetch>();

function jsonResponse(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

describe("cookie-authenticated API client", () => {
  beforeEach(() => {
    vi.resetModules();
    fetchMock.mockReset();
    vi.stubGlobal("fetch", fetchMock);
  });

  it("sends credentials and the backend CSRF token for registration", async () => {
    fetchMock
      .mockResolvedValueOnce(jsonResponse({ csrf_token: "csrf-test-token" }))
      .mockResolvedValueOnce(
        jsonResponse(
          {
            id: "farmer-1",
            full_name: "A Farmer",
            email: "a@example.com",
            created_at: "2026-01-01T00:00:00Z",
          },
          201,
        ),
      );
    const { authService } = await import("./authService");

    const user = await authService.register({
      full_name: "A Farmer",
      email: "a@example.com",
      password: "farmer-password-123",
    });

    expect(user.id).toBe("farmer-1");
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(fetchMock.mock.calls[0][1]?.credentials).toBe("include");
    expect(fetchMock.mock.calls[1][1]?.credentials).toBe("include");
    expect(new Headers(fetchMock.mock.calls[1][1]?.headers).get("X-CSRF-Token")).toBe(
      "csrf-test-token",
    );
    expect(JSON.parse(String(fetchMock.mock.calls[1][1]?.body))).toEqual({
      full_name: "A Farmer",
      email: "a@example.com",
      password: "farmer-password-123",
    });
  });

  it("normalizes backend error responses into useful ApiError messages", async () => {
    fetchMock
      .mockResolvedValueOnce(jsonResponse({ csrf_token: "csrf-test-token" }))
      .mockResolvedValueOnce(
        jsonResponse({ detail: "An account with this email already exists" }, 409),
      );
    const { authService } = await import("./authService");
    const { ApiError } = await import("./apiClient");

    await expect(
      authService.register({
        full_name: "A Farmer",
        email: "a@example.com",
        password: "farmer-password-123",
      }),
    ).rejects.toMatchObject({
      name: "ApiError",
      status: 409,
      message: "An account with this email already exists",
    } satisfies Partial<InstanceType<typeof ApiError>>);
  });

  it("coalesces concurrent expired-session refreshes and retries each request once", async () => {
    const requestCounts = new Map<string, number>();
    let refreshCalls = 0;
    fetchMock.mockImplementation(async (input, init) => {
      const url = String(input);
      if (url.endsWith("/api/v1/auth/csrf")) {
        return jsonResponse({ csrf_token: "csrf-refresh-token" });
      }
      if (url.endsWith("/api/v1/auth/refresh")) {
        refreshCalls += 1;
        await new Promise((resolve) => setTimeout(resolve, 20));
        expect(init?.credentials).toBe("include");
        expect(new Headers(init?.headers).get("X-CSRF-Token")).toBe("csrf-refresh-token");
        return jsonResponse({ id: "farmer-1" });
      }
      const count = (requestCounts.get(url) ?? 0) + 1;
      requestCounts.set(url, count);
      return count === 1
        ? jsonResponse({ detail: "Authentication required" }, 401)
        : jsonResponse({ ok: true });
    });
    const { apiClient } = await import("./apiClient");

    const [first, second] = await Promise.all([
      apiClient.get<{ ok: boolean }>("/api/private/first"),
      apiClient.get<{ ok: boolean }>("/api/private/second"),
    ]);

    expect(first.ok).toBe(true);
    expect(second.ok).toBe(true);
    expect(refreshCalls).toBe(1);
    expect([...requestCounts.values()]).toEqual([2, 2]);
  });

  it("does not loop when refresh itself fails", async () => {
    fetchMock
      .mockResolvedValueOnce(jsonResponse({ detail: "Authentication required" }, 401))
      .mockResolvedValueOnce(jsonResponse({ csrf_token: "csrf-refresh-token" }))
      .mockResolvedValueOnce(jsonResponse({ detail: "Authentication required" }, 401));
    const { apiClient } = await import("./apiClient");

    await expect(apiClient.get("/api/private")).rejects.toMatchObject({
      status: 401,
      message: "Your session has expired. Please log in again.",
    });
    expect(fetchMock).toHaveBeenCalledTimes(3);
  });
});
