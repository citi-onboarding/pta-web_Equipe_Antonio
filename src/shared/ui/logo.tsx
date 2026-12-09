import logoPaths from "@/shared/assets/brand/logo-paths.json";

type LogoProps = {
  variant?: "full" | "no-tagline" | "symbol";
  decorative?: boolean;
  /** The light around "LUX". Only for the large logo on a dark page. */
  halo?: boolean;
  className?: string;
};

export function Logo({
  variant = "full",
  decorative = false,
  halo = false,
  className,
}: LogoProps) {
  const { parts, viewBox, viewBoxSemTagline, viewBoxSimbolo } =
    logoPaths.distrilux;
  const box =
    variant === "symbol"
      ? viewBoxSimbolo
      : variant === "full"
        ? viewBox
        : viewBoxSemTagline;
  return (
    <svg
      viewBox={box.join(" ")}
      role={decorative ? undefined : "img"}
      aria-hidden={decorative || undefined}
      aria-label={
        decorative
          ? undefined
          : variant === "full"
            ? "DistriLux, materiais elétricos"
            : "DistriLux"
      }
      className={className}
    >
      {variant !== "symbol" && (
        <g className="fill-prata-forte">
          {parts.linhas.rects.map(([x, y, width, height, rx]) => (
            <rect key={y} x={x} y={y} width={width} height={height} rx={rx} />
          ))}
        </g>
      )}
      <path className="fill-azul" fillRule="evenodd" d={parts.simbolo.d} />
      {variant !== "symbol" && (
        // Without the tagline below it, the name is centered on the symbol.
        <g
          transform={variant === "no-tagline" ? "translate(0 9.6)" : undefined}
        >
          <path className="fill-ink" d={parts.distri.d} />
          <path
            className={`fill-azul ${halo ? "logo-halo" : ""}`}
            d={parts.lux.d}
          />
        </g>
      )}
      {variant === "full" && (
        <path className="fill-prata-forte" d={parts.tagline.d} />
      )}
    </svg>
  );
}
