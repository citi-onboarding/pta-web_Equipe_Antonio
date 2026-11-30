import type { ComponentProps } from "react";

type ButtonProps = ComponentProps<"button"> & {
  variant?: "primary" | "secondary";
  size?: "md" | "sm";
};

const variants = {
  primary: "border-foreground bg-foreground text-background",
  secondary: "border-current bg-background text-foreground",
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
      className={`focus-visible:outline-foreground inline-flex items-center justify-center gap-2 rounded-md border font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 ${variants[variant]} ${sizes[size]} ${disabled ? "opacity-50" : "hover:opacity-75"} ${className}`}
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
