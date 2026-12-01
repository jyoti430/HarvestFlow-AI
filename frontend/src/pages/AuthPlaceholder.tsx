import { Link } from "react-router-dom";
import { Sprout } from "lucide-react";

export function AuthPlaceholder({ mode }: { mode: "login" | "register" }) {
  const isRegister = mode === "register";

  return (
    <main className="flex min-h-screen items-center justify-center bg-background px-4 py-10 text-foreground">
      <title>{isRegister ? "Register" : "Log in"} — HarvestFlow AI</title>
      <section className="w-full max-w-md rounded-2xl border bg-card p-6 text-center shadow-sm sm:p-8">
        <Link
          to="/"
          className="mx-auto flex w-fit items-center gap-2 font-semibold"
          aria-label="HarvestFlow AI home"
        >
          <Sprout className="h-5 w-5 text-primary" aria-hidden="true" /> HarvestFlow AI
        </Link>
        <h1 className="mt-8 text-2xl font-semibold">
          {isRegister ? "Farmer registration" : "Log in"}
        </h1>
        <p className="mt-3 text-sm leading-6 text-muted-foreground">
          {isRegister
            ? "Farmer accounts are not available yet. Registration will be added in a later phase."
            : "Account login is not available yet. Authentication will be added in a later phase."}
        </p>
        <Link
          to="/dashboard"
          className="mt-6 inline-flex min-h-11 w-full items-center justify-center rounded-md bg-primary px-4 py-3 text-sm font-semibold text-primary-foreground hover:bg-primary/90"
        >
          Continue to dashboard preview
        </Link>
        <Link
          to="/"
          className="mt-4 inline-block text-sm text-muted-foreground underline-offset-4 hover:text-foreground hover:underline"
        >
          Back to home
        </Link>
      </section>
    </main>
  );
}
