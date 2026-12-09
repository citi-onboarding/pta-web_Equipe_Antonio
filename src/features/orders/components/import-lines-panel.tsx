import type { OrderImport } from "@/shared/lib/order-import";
import { Card } from "@/shared/ui/card";
import { StatusChip } from "@/shared/ui/status-chip";

export function ImportLinesPanel({ lines }: { lines: OrderImport["lines"] }) {
  const review = lines.filter((line) => line.status !== "matched");
  if (review.length === 0) return null;

  return (
    <Card title="Linhas do PDF para revisar">
      <ol className="grid gap-3">
        {review.map((line) => (
          <li
            key={line.lineNumber}
            className="border-line grid gap-2 border-b pb-3 last:border-0 last:pb-0"
          >
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-semibold tabular-nums">
                Linha {line.lineNumber}
              </span>
              <StatusChip
                tone="warn"
                label={
                  line.status === "not_found"
                    ? "Não encontrada"
                    : "Para revisar"
                }
              />
            </div>
            <p className="break-words">
              {line.printedText ?? "Texto do PDF não está mais disponível."}
            </p>
            {line.productCode ? (
              <p className="text-ink-muted text-sm">
                Produto: {line.productCode}
              </p>
            ) : null}
          </li>
        ))}
      </ol>
    </Card>
  );
}
