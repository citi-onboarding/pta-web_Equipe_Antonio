import type { ComponentProps } from "react";

type ButtonProps = ComponentProps<"button"> & {
  variant?: "primary" | "secondary";
  size?: "md" | "sm";
};

export function Button({ variant, size, ...props }: ButtonProps) {
  void variant;
  void size;
  return <button {...props} />;
}
