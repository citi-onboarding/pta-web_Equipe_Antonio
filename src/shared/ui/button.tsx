import type { ComponentProps } from "react";

type ButtonProps = ComponentProps<"button"> & {
  variant?: "primary" | "secondary";
  size?: "md" | "sm";
};

const variants = {
  primary:
    "border-azul bg-azul text-on-azul hover:border-azul-hover hover:bg-azul-hover",
  secondary: "border-line-forte bg-transparent text-ink hover:bg-surface-alt",
};

const sizes = {
  md: "min-h-12 px-5 py-3 text-base",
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
      className={`focus-visible:outline-azul font-display inline-flex items-center justify-center gap-2 rounded-md border font-bold focus-visible:outline-2 focus-visible:outline-offset-2 ${variants[variant]} ${sizes[size]} ${disabled ? "opacity-50" : ""} ${className}`}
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
