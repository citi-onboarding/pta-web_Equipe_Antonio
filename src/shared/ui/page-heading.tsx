export function PageHeading({ title }: { title: string }) {
  return (
    <h1 className="border-line font-display text-ink border-b pb-3 text-3xl font-extrabold tracking-tight break-words sm:pb-4 sm:text-4xl">
      {title}
    </h1>
  );
}
