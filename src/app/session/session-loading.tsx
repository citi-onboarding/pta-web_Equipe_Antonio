export function SessionLoading() {
  return (
    <div className="bg-surface-alt grid min-h-dvh place-items-center p-4">
      <p role="status" className="ui-loading-status text-ink font-medium">
        Carregando…
      </p>
    </div>
  );
}
