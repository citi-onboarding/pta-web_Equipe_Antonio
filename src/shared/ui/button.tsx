import type { ComponentProps } from "react";

type ButtonProps = ComponentProps<"button"> & {
  variant?: "primary" | "secondary" | "success" | "choice" | "chosen" | "link";
  /** A `link` looks like text, so it has no size. */
  size?: "md" | "sm";
  /**
   * A short wait, such as a save in progress: clicks are ignored but the
   * button keeps its look, so it does not flash as unavailable on each save.
   */
  busy?: boolean;
};

const variants = {
  primary: "ui-glow border-azul bg-azul text-on-azul",
  secondary: "border-line-forte bg-transparent text-ink",
  // A done action, such as a product already added: pair it with text.
  success: "border-ok bg-ok-bg text-ok",
  // A pick in a list, such as adding a product: faded until hovered or pressed.
  choice: "border-line-forte bg-transparent text-ink-muted",
  // A pick already made, such as a product in the order: blue.
  chosen: "border-azul bg-azul text-on-azul",
  // An action beside links, such as a download in a table row.
  link: "text-azul",
};

const hovers = {
  primary: "hover:border-azul-hover hover:bg-azul-hover",
  secondary: "hover:bg-surface-alt",
  success: "hover:border-ink",
  choice:
    "hover:border-azul hover:bg-azul-bg hover:text-azul active:border-azul active:bg-azul active:text-on-azul",
  chosen: "hover:border-azul-hover hover:bg-azul-hover",
  link: "hover:text-azul-hover",
};

// Unavailable actions drop their own colors: a faded primary blue still read
// as available. ink-muted on surface-alt keeps at least 4.5:1 in both schemes.
const unavailable =
  "border-line bg-surface-alt text-ink-muted cursor-not-allowed";
const unavailableLink = "text-ink-muted cursor-not-allowed";

const sizes = {
  md: "min-h-12 px-6 py-3 text-base",
  sm: "min-h-9 px-3 py-2 text-sm",
};

const box = "font-display justify-center border font-bold";
const link = "min-h-9 text-sm font-semibold underline underline-offset-4";

export function Button({
  variant = "primary",
  size = "md",
  disabled = false,
  busy = false,
  type = "button",
  className = "",
  onClick,
  ...props
}: ButtonProps) {
  const isLink = variant === "link";
  const shape = isLink ? link : `${box} ${sizes[size]}`;
  const muted = isLink ? unavailableLink : unavailable;

  return (
    <button
      {...props}
      type={type}
      aria-disabled={disabled || undefined}
      aria-busy={(!disabled && busy) || undefined}
      className={`ui-interactive inline-flex items-center gap-2 rounded-md ${shape} ${disabled ? muted : busy ? `${variants[variant]} cursor-progress` : `${variants[variant]} ${hovers[variant]}`} ${className}`}
      onClick={(event) => {
        if (disabled || busy) {
          event.preventDefault();
          return;
        }
        onClick?.(event);
      }}
    />
  );
}
