export function PageHeading({ title }: { title: string }) {
  return (
    <h1 className="font-display text-3xl font-semibold tracking-tight">
      {title}
    </h1>
  );
}
