import { useState, type FormEvent } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { Sprout } from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import { ApiError } from "@/services/apiClient";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { resolveReturnLocation } from "@/components/auth/RouteGuards";

export function AuthPage({ mode }: { mode: "login" | "register" }) {
  const isRegister = mode === "register";
  const { login, register } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setIsSubmitting(true);
    const form = new FormData(event.currentTarget);
    const fullName = String(form.get("full_name") ?? "").trim();
    const email = String(form.get("email") ?? "")
      .trim()
      .toLowerCase();
    const password = String(form.get("password") ?? "");
    const confirmPassword = String(form.get("confirm_password") ?? "");

    if (isRegister && password !== confirmPassword) {
      setError("The passwords do not match.");
      setIsSubmitting(false);
      return;
    }

    try {
      if (isRegister) {
        // The backend creates a session and sets cookies after successful registration.
        await register({ full_name: fullName, email, password });
      } else {
        await login({ email, password });
      }
      navigate(resolveReturnLocation((location.state as { from?: unknown } | null)?.from), {
        replace: true,
      });
    } catch (caught) {
      if (caught instanceof ApiError) {
        setError(
          caught.status === 401 && !isRegister ? "Email or password is incorrect." : caught.message,
        );
      } else {
        setError("We could not complete that request. Please try again.");
      }
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-background px-4 py-10 text-foreground">
      <title>{isRegister ? "Register" : "Log in"} — HarvestFlow AI</title>
      <section className="w-full max-w-md rounded-2xl border bg-card p-6 shadow-sm sm:p-8">
        <Link
          to="/"
          className="mx-auto flex w-fit items-center gap-2 font-semibold"
          aria-label="HarvestFlow AI home"
        >
          <Sprout className="h-5 w-5 text-primary" aria-hidden="true" /> HarvestFlow AI
        </Link>
        <h1 className="mt-8 text-center text-2xl font-semibold">
          {isRegister ? "Create a farmer account" : "Welcome back"}
        </h1>
        <p className="mt-2 text-center text-sm leading-6 text-muted-foreground">
          {isRegister
            ? "Save your details securely to access HarvestFlow decision support."
            : "Log in to continue to your HarvestFlow workspace."}
        </p>

        <form className="mt-6 space-y-4" onSubmit={(event) => void handleSubmit(event)}>
          {isRegister ? (
            <div className="space-y-2">
              <Label htmlFor="full_name">Full name</Label>
              <Input
                id="full_name"
                name="full_name"
                autoComplete="name"
                maxLength={120}
                required
                disabled={isSubmitting}
              />
            </div>
          ) : null}
          <div className="space-y-2">
            <Label htmlFor="email">Email</Label>
            <Input
              id="email"
              name="email"
              type="email"
              autoComplete="email"
              maxLength={320}
              required
              disabled={isSubmitting}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="password">Password</Label>
            <Input
              id="password"
              name="password"
              type="password"
              autoComplete={isRegister ? "new-password" : "current-password"}
              minLength={isRegister ? 12 : 1}
              maxLength={128}
              required
              disabled={isSubmitting}
              aria-describedby={isRegister ? "password-help" : undefined}
            />
            {isRegister ? (
              <p id="password-help" className="text-xs text-muted-foreground">
                Use 12 to 128 characters.
              </p>
            ) : null}
          </div>
          {isRegister ? (
            <div className="space-y-2">
              <Label htmlFor="confirm_password">Confirm password</Label>
              <Input
                id="confirm_password"
                name="confirm_password"
                type="password"
                autoComplete="new-password"
                minLength={12}
                maxLength={128}
                required
                disabled={isSubmitting}
              />
            </div>
          ) : null}

          {error ? (
            <p
              role="alert"
              className="rounded-md border border-destructive/30 bg-destructive/5 p-3 text-sm text-destructive"
            >
              {error}
            </p>
          ) : null}

          <Button type="submit" className="min-h-11 w-full" disabled={isSubmitting}>
            {isSubmitting
              ? isRegister
                ? "Creating account…"
                : "Logging in…"
              : isRegister
                ? "Create account"
                : "Log in"}
          </Button>
        </form>

        <p className="mt-5 text-center text-sm text-muted-foreground">
          {isRegister ? "Already have an account?" : "New to HarvestFlow?"}{" "}
          <Link
            to={isRegister ? "/login" : "/register"}
            state={location.state}
            className="font-medium text-primary underline-offset-4 hover:underline"
          >
            {isRegister ? "Log in" : "Create an account"}
          </Link>
        </p>
        <Link
          to="/"
          className="mt-4 inline-block w-full text-center text-sm text-muted-foreground underline-offset-4 hover:text-foreground hover:underline"
        >
          Back to home
        </Link>
      </section>
    </main>
  );
}
