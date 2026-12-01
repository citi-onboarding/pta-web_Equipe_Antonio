import type { ComponentProps } from "react";

type ButtonProps = ComponentProps<"button"> & {
  variant?: "primary" | "secondary";
  size?: "md" | "sm";
};

const variants = {
  primary: "border-azul bg-azul text-on-azul",
  secondary: "border-line-forte bg-transparent text-ink",
};

const hovers = {
  primary: "hover:border-azul-hover hover:bg-azul-hover",
  secondary: "hover:bg-surface-alt",
};

const sizes = {
  md: "min-h-12 px-6 py-3 text-base",
  sm: "min-h-9 px-3 py-2 text-sm",
};

export function Button({
  variant = "primary",
  size = "md",
  disabled = false,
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
      className={`font-display inline-flex items-center justify-center gap-2 rounded-md border font-bold ${variants[variant]} ${sizes[size]} ${disabled ? "opacity-50" : hovers[variant]} ${className}`}
      onClick={(event) => {
        if (disabled) {
          event.preventDefault();
          return;
        }
        onClick?.(event);
      }}
    />
  );
}
