import { useSyncExternalStore } from "react";

import {
  chooseTheme,
  currentTheme,
  subscribeToTheme,
} from "@/shared/lib/theme";
import { Icon } from "@/shared/ui/icon";

const choices = [
  { theme: "system", name: "Tema do sistema", icon: "monitor" },
  { theme: "light", name: "Tema claro", icon: "sun" },
  { theme: "dark", name: "Tema escuro", icon: "moon" },
] as const;

export function ThemeControl() {
  const current = useSyncExternalStore(subscribeToTheme, currentTheme);

  return (
    <div
      role="group"
      aria-label="Tema"
      className="border-line bg-surface grid h-11 grid-cols-3 rounded-full border md:h-9"
    >
      {choices.map(({ theme, name, icon }) => (
        <button
          key={theme}
          type="button"
          aria-label={name}
          title={name}
          aria-pressed={theme === current}
          onClick={() => chooseTheme(theme)}
          className="text-ink hover:bg-surface-alt aria-pressed:bg-surface-alt grid place-items-center rounded-full"
        >
          <Icon name={icon} />
        </button>
      ))}
    </div>
  );
}
