import type { ComponentProps } from "react";

type ButtonProps = ComponentProps<"button"> & {
  variant?: "primary" | "secondary" | "success";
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
};

const hovers = {
  primary: "hover:border-azul-hover hover:bg-azul-hover",
  secondary: "hover:bg-surface-alt",
  success: "hover:border-ink",
};

// Unavailable actions drop their own colors: a faded primary blue still read
// as available. ink-muted on surface-alt keeps at least 4.5:1 in both schemes.
const unavailable =
  "border-line bg-surface-alt text-ink-muted cursor-not-allowed";

const sizes = {
  md: "min-h-12 px-6 py-3 text-base",
  sm: "min-h-9 px-3 py-2 text-sm",
};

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
  return (
    <button
      {...props}
      type={type}
      aria-disabled={disabled || undefined}
      aria-busy={(!disabled && busy) || undefined}
      className={`ui-interactive font-display inline-flex items-center justify-center gap-2 rounded-md border font-bold ${sizes[size]} ${disabled ? unavailable : busy ? `${variants[variant]} cursor-progress` : `${variants[variant]} ${hovers[variant]}`} ${className}`}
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
