import { useId, useState } from "react";

import { formatRecifeFullDateTime } from "@/shared/lib/datetime";
import { Button } from "@/shared/ui/button";

import { forwardMessage, isAlreadyForwarded } from "../lib/forward-problems";
import { forwardDestinationLabels } from "../types/document-forward";
import type {
  ForwardDestination,
  ForwardState,
} from "../types/document-forward";

const destinations = ["FINANCE", "MANAGER"] as const;

/**
 * The uploader's choice for an other document. The AI suggestion only
 * pre-selects an option: nothing is sent until the button is pressed, and the
 * server decides who may forward.
 */
export function ForwardPanel({
  state,
  suggestion,
  busy,
  error,
  onForward,
}: {
  state: ForwardState;
  suggestion: ForwardDestination | null;
  busy: boolean;
  error: Error | null;
  onForward: (destination: ForwardDestination) => void;
}) {
  const titleId = useId();
  const [chosen, setChosen] = useState<ForwardDestination | null>(suggestion);

  if (state.forward) {
    return (
      <div className="grid gap-1">
        <p role="status" className="text-ink text-sm font-semibold">
          Encaminhado para {forwardDestinationLabels[state.forward.destination]}{" "}
          em {formatRecifeFullDateTime(state.forward.forwardedAt)}
        </p>
        {error && isAlreadyForwarded(error) ? (
          <p className="text-ink-muted text-sm">
            Este documento já tinha sido encaminhado antes.
          </p>
        ) : null}
      </div>
    );
  }
  if (!state.canForward) return null;

  return (
    <div className="grid justify-items-start gap-3">
      <p id={titleId} className="font-display text-ink font-bold">
        Encaminhar documento
      </p>
      <div role="radiogroup" aria-labelledby={titleId} className="grid gap-2">
        {destinations.map((destination) => (
          <label
            key={destination}
            className="text-ink flex min-h-9 items-center gap-2"
          >
            <input
              type="radio"
              name="forward-destination"
              value={destination}
              checked={chosen === destination}
              onChange={() => setChosen(destination)}
            />
            {forwardDestinationLabels[destination]}
          </label>
        ))}
      </div>
      <Button
        size="sm"
        busy={busy}
        disabled={chosen === null}
        onClick={() => {
          if (chosen) onForward(chosen);
        }}
      >
        {busy ? "Encaminhando…" : "Encaminhar"}
      </Button>
      {chosen === null ? (
        <p className="text-ink-muted text-sm">
          Escolha um destino para encaminhar.
        </p>
      ) : null}
      {error ? (
        <p role="alert" className="text-bad text-sm font-semibold">
          {forwardMessage(error)}
        </p>
      ) : null}
    </div>
  );
}
