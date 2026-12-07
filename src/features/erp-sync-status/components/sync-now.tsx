import { Button } from "@/shared/ui/button";

import type { RunMessage } from "../lib/run-labels";

export function SyncNow({
  running,
  message,
  onRun,
}: {
  running: boolean;
  message: RunMessage | null;
  onRun: () => void;
}) {
  return (
    <div className="border-line bg-surface-raised grid min-w-0 justify-items-start gap-4 rounded-lg border p-4 sm:p-6">
      <p>
        Busca agora no ERP os clientes, os produtos e os títulos, sem esperar a
        rodada automática.
      </p>
      <Button disabled={running} onClick={onRun}>
        {running ? "Sincronizando…" : "Sincronizar agora"}
      </Button>
      {/* Always mounted, so each result is announced when it arrives. */}
      <p
        role="status"
        className={`empty:hidden ${message?.problem ? "text-bad font-semibold" : ""}`}
      >
        {message?.text ?? ""}
      </p>
    </div>
  );
}
