/** The page's shape while the first answer is pending. */
export function MetricsSkeleton() {
  return (
    <div className="flex flex-col gap-6" aria-busy="true">
      <p role="status" className="sr-only">
        Carregando…
      </p>
      <div className="mt-skeleton mt-skeleton-hero" aria-hidden="true" />
      <div className="mt-skeleton mt-skeleton-card" aria-hidden="true" />
    </div>
  );
}
