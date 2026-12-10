import { useState } from "react";

import { Icon } from "@/shared/ui/icon";

import { SignInCity } from "./sign-in-city";
import { SignInTruck } from "./sign-in-truck";

/** The truck on its way through the city. Decorative: it says nothing. */
export function SignInScene() {
  const [paused, setPaused] = useState(false);

  return (
    <div className="sign-in-scene">
      <div aria-hidden="true" data-paused={paused} className="scene">
        <SignInCity />
        <SignInTruck />
      </div>
      {/* With reduced motion the scene is still and there is nothing to pause. */}
      <button
        type="button"
        aria-label={paused ? "Retomar animação" : "Pausar animação"}
        onClick={() => setPaused(!paused)}
        className="sign-in-pause ui-interactive border-line-forte bg-surface text-ink-muted hover:text-ink inline-flex size-10 items-center justify-center rounded-full border motion-reduce:hidden"
      >
        <Icon name={paused ? "play" : "pause"} />
      </button>
    </div>
  );
}
