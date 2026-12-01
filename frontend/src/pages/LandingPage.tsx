import { Link } from "react-router-dom";
import { ArrowRight, CloudSun, ClipboardList, Leaf, Sprout, Warehouse } from "lucide-react";

const steps = [
  {
    icon: ClipboardList,
    title: "Add harvest details",
    description: "Start with the crop, quantity, harvest date and where it was harvested.",
  },
  {
    icon: CloudSun,
    title: "Review conditions",
    description:
      "See available weather information and account for storage and transport constraints.",
  },
  {
    icon: Warehouse,
    title: "Choose a next step",
    description: "Get a clear, explainable recommendation for handling, storage or dispatch.",
  },
];

export function LandingPage() {
  return (
    <main className="min-h-screen bg-background text-foreground">
      <header className="border-b bg-card/90">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-4 sm:px-6 lg:px-8">
          <Link to="/" className="flex min-w-0 items-center gap-3" aria-label="HarvestFlow AI home">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary text-primary-foreground">
              <Sprout className="h-5 w-5" aria-hidden="true" />
            </span>
            <span>
              <span className="block text-base font-semibold">HarvestFlow AI</span>
              <span className="block text-xs text-muted-foreground">
                Post-harvest decision support
              </span>
            </span>
          </Link>

          <nav aria-label="Main navigation" className="flex shrink-0 items-center gap-2 sm:gap-4">
            <a
              href="#how-it-works"
              className="hidden text-sm text-muted-foreground hover:text-foreground sm:inline"
            >
              How it works
            </a>
            <Link to="/login" className="rounded-md px-3 py-2 text-sm font-medium hover:bg-muted">
              Log in
            </Link>
            <Link
              to="/register"
              className="rounded-md bg-primary px-3 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90"
            >
              Register
            </Link>
          </nav>
        </div>
      </header>

      <section className="mx-auto grid max-w-7xl gap-10 px-4 py-14 sm:px-6 sm:py-20 lg:grid-cols-[1.1fr_0.9fr] lg:items-center lg:px-8 lg:py-24">
        <div className="max-w-2xl">
          <div className="mb-5 inline-flex items-center gap-2 rounded-full border bg-card px-3 py-1.5 text-sm text-muted-foreground">
            <Leaf className="h-4 w-4 text-primary" aria-hidden="true" />
            Clearer choices after harvest
          </div>
          <h1 className="text-4xl font-semibold leading-tight tracking-tight sm:text-5xl lg:text-6xl">
            A better next step for your harvest.
          </h1>
          <p className="mt-5 max-w-xl text-base leading-7 text-muted-foreground sm:text-lg">
            HarvestFlow helps farmers think through spoilage risk, weather, storage and transport
            before deciding how to handle harvested produce.
          </p>
          <p className="mt-3 max-w-xl text-sm leading-6 text-muted-foreground">
            Recommendations are decision support based on the information available. You stay in
            control of every decision.
          </p>
          <div className="mt-8 flex flex-col gap-3 sm:flex-row">
            <Link
              to="/dashboard"
              className="inline-flex min-h-11 items-center justify-center gap-2 rounded-md bg-primary px-5 py-3 text-sm font-semibold text-primary-foreground hover:bg-primary/90"
            >
              Explore the dashboard <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
            <a
              href="#how-it-works"
              className="inline-flex min-h-11 items-center justify-center rounded-md border bg-card px-5 py-3 text-sm font-semibold hover:bg-muted"
            >
              See how it works
            </a>
          </div>
          <p className="mt-4 text-xs text-muted-foreground">
            This preview uses sample storage, market and transport information. It does not track
            real shipments or measured outcomes.
          </p>
        </div>

        <div className="rounded-2xl border bg-card p-5 shadow-sm sm:p-7">
          <div className="flex items-start gap-4">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
              <Sprout className="h-5 w-5" aria-hidden="true" />
            </div>
            <div>
              <h2 className="font-semibold">Post-harvest decisions, made clearer</h2>
              <p className="mt-1 text-sm leading-6 text-muted-foreground">
                A practical workflow for reviewing the factors that can affect harvested produce.
              </p>
            </div>
          </div>
          <ol className="mt-6 space-y-5">
            {steps.map(({ icon: Icon, title, description }, index) => (
              <li key={title} className="flex gap-4">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-muted text-sm font-semibold">
                  {index + 1}
                </span>
                <div className="flex-1 border-b pb-5 last:border-0 last:pb-0">
                  <h3 className="flex items-center gap-2 text-sm font-semibold">
                    <Icon className="h-4 w-4 text-primary" aria-hidden="true" /> {title}
                  </h3>
                  <p className="mt-1 text-sm leading-6 text-muted-foreground">{description}</p>
                </div>
              </li>
            ))}
          </ol>
          <div className="mt-6 rounded-lg bg-muted/70 p-4 text-sm leading-6 text-muted-foreground">
            Live weather is identified where available. Market, storage and transport examples are
            labelled as samples.
          </div>
        </div>
      </section>

      <section id="how-it-works" className="border-y bg-card/60">
        <div className="mx-auto grid max-w-7xl gap-6 px-4 py-10 sm:px-6 md:grid-cols-3 lg:px-8">
          {steps.map(({ icon: Icon, title, description }) => (
            <article key={title} className="rounded-xl border bg-card p-5">
              <Icon className="h-5 w-5 text-primary" aria-hidden="true" />
              <h2 className="mt-3 font-semibold">{title}</h2>
              <p className="mt-2 text-sm leading-6 text-muted-foreground">{description}</p>
            </article>
          ))}
        </div>
      </section>

      <footer className="mx-auto flex max-w-7xl flex-col gap-3 px-4 py-6 text-sm text-muted-foreground sm:flex-row sm:items-center sm:justify-between sm:px-6 lg:px-8">
        <span>HarvestFlow AI · Post-harvest decision support</span>
        <Link
          to="/dashboard"
          className="font-medium text-foreground underline-offset-4 hover:underline"
        >
          Open the dashboard
        </Link>
      </footer>
    </main>
  );
}
