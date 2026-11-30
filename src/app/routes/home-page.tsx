import { Link } from "react-router-dom";

export function HomePage() {
  return (
    <main className="mx-auto flex min-h-screen w-full max-w-5xl flex-col justify-center px-6 py-20 sm:px-10">
      <div className="max-w-3xl">
        <p className="text-azul text-sm font-semibold tracking-widest uppercase">
          React and Vite scalable core
        </p>
        <h1 className="font-display text-ink mt-4 text-4xl font-semibold tracking-tight sm:text-6xl">
          Start with enforced architecture, not accidental conventions.
        </h1>
        <p className="text-ink-muted mt-6 text-lg leading-8">
          This boilerplate includes typed environment variables, an extensible
          API client, routing, server-state management, architectural
          boundaries, tests, CI, and production-ready static delivery.
        </p>
      </div>
      <div className="mt-10 flex flex-wrap gap-4 text-sm font-medium">
        <a
          className="bg-azul text-on-azul hover:bg-azul-hover rounded-full px-5 py-3 transition"
          href="https://vite.dev/guide/"
        >
          Vite documentation
        </a>
        <a
          className="border-line text-ink-muted hover:bg-surface-alt rounded-full border px-5 py-3 transition"
          href="/health.json"
        >
          Static health check
        </a>
        <Link
          className="border-line text-ink-muted hover:bg-surface-alt rounded-full border px-5 py-3 transition"
          to="/missing-route"
        >
          Routing example
        </Link>
      </div>
    </main>
  );
}
