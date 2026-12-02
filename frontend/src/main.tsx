import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Component, StrictMode, type ErrorInfo, type ReactNode } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter, Route, Routes } from "react-router-dom";
import { Toaster } from "@/components/ui/sonner";
import { AppLayout } from "@/components/layout/AppLayout";
import { RegionProvider } from "@/contexts/RegionContext";
import { reportLovableError } from "@/lib/lovable-error-reporting";
import { AuthPage } from "@/pages/AuthPlaceholder";
import { AuthProvider } from "@/contexts/AuthContext";
import { GuestRoute, ProtectedRoute } from "@/components/auth/RouteGuards";
import { Dashboard } from "@/pages/Dashboard";
import { DecisionEngine } from "@/pages/DecisionEngine";
import { Impact } from "@/pages/Impact";
import { LandingPage } from "@/pages/LandingPage";
import { SimulationLab } from "@/pages/SimulationLab";
import "./styles.css";

const queryClient = new QueryClient();

function Page({
  title,
  description,
  children,
}: {
  title: string;
  description: string;
  children: ReactNode;
}) {
  return (
    <>
      <title>{title}</title>
      <meta name="description" content={description} />
      <AppLayout>{children}</AppLayout>
    </>
  );
}

class ErrorBoundary extends Component<{ children: ReactNode }, { error: Error | null }> {
  state = { error: null as Error | null };

  static getDerivedStateFromError(error: Error) {
    return { error };
  }

  componentDidCatch(error: Error, _info: ErrorInfo) {
    console.error(error);
    reportLovableError(error, { boundary: "react_root_error_boundary" });
  }

  render() {
    if (this.state.error) {
      return (
        <main className="flex min-h-screen items-center justify-center bg-background px-4">
          <div className="max-w-md text-center">
            <h1 className="text-xl font-semibold tracking-tight text-foreground">
              This page didn't load
            </h1>
            <p className="mt-2 text-sm text-muted-foreground">
              Something went wrong on our end. You can try refreshing or head back home.
            </p>
            <div className="mt-6 flex flex-wrap justify-center gap-2">
              <button
                onClick={() => window.location.reload()}
                className="inline-flex items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
              >
                Try again
              </button>
              <a
                href="/"
                className="inline-flex items-center justify-center rounded-md border border-input bg-background px-4 py-2 text-sm font-medium text-foreground hover:bg-accent"
              >
                Go home
              </a>
            </div>
          </div>
        </main>
      );
    }
    return this.props.children;
  }
}

function NotFound() {
  return (
    <main className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="max-w-md text-center">
        <h1 className="text-7xl font-bold text-foreground">404</h1>
        <h2 className="mt-4 text-xl font-semibold text-foreground">Page not found</h2>
        <p className="mt-2 text-sm text-muted-foreground">
          The page you're looking for doesn't exist or has been moved.
        </p>
        <a
          href="/"
          className="mt-6 inline-flex items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
        >
          Go home
        </a>
      </div>
    </main>
  );
}

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <ErrorBoundary>
        <AuthProvider>
          <RegionProvider>
            <BrowserRouter>
              <Routes>
                <Route
                  element={
                    <>
                      <title>HarvestFlow AI — Post-harvest decision support</title>
                      <LandingPage />
                    </>
                  }
                  path="/"
                />
                <Route
                  element={
                    <GuestRoute>
                      <AuthPage mode="login" />
                    </GuestRoute>
                  }
                  path="/login"
                />
                <Route
                  element={
                    <GuestRoute>
                      <AuthPage mode="register" />
                    </GuestRoute>
                  }
                  path="/register"
                />
                <Route
                  element={
                    <ProtectedRoute>
                      <Page
                        title="Dashboard — HarvestFlow AI"
                        description="Weather information and clearly labelled planning examples."
                      >
                        <Dashboard />
                      </Page>
                    </ProtectedRoute>
                  }
                  path="/dashboard"
                />
                <Route
                  element={
                    <ProtectedRoute>
                      <Page
                        title="Decision Engine — HarvestFlow AI"
                        description="Rule-based directives for perishable supply-chain operations."
                      >
                        <DecisionEngine />
                      </Page>
                    </ProtectedRoute>
                  }
                  path="/decision-engine"
                />
                <Route
                  element={
                    <ProtectedRoute>
                      <Page
                        title="Simulation Lab — HarvestFlow AI"
                        description="Interactive scenario testing for perishable supply-chain decisions."
                      >
                        <SimulationLab />
                      </Page>
                    </ProtectedRoute>
                  }
                  path="/simulation-lab"
                />
                <Route
                  element={
                    <ProtectedRoute>
                      <Page
                        title="Impact — HarvestFlow AI"
                        description="Demonstration analytics for food, revenue and carbon impact."
                      >
                        <Impact />
                      </Page>
                    </ProtectedRoute>
                  }
                  path="/impact"
                />
                <Route element={<NotFound />} path="*" />
              </Routes>
            </BrowserRouter>
          </RegionProvider>
        </AuthProvider>
      </ErrorBoundary>
      <Toaster />
    </QueryClientProvider>
  </StrictMode>,
);
