import logoPaths from "@/shared/assets/brand/logo-paths.json";

type LogoProps = {
  variant?: "full" | "no-tagline" | "symbol";
  decorative?: boolean;
  /** The light around "LUX". Only for the large logo on a dark page. */
  halo?: boolean;
  /** A band of light that runs across the name now and then (CSS drives it). */
  shine?: boolean;
  className?: string;
};

export function Logo({
  variant = "full",
  decorative = false,
  halo = false,
  shine = false,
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
        <g className="logo-lines fill-prata-forte">
          {parts.linhas.rects.map(([x, y, width, height, rx]) => (
            <rect key={y} x={x} y={y} width={width} height={height} rx={rx} />
          ))}
        </g>
      )}
      <path
        className="logo-symbol fill-azul"
        fillRule="evenodd"
        d={parts.simbolo.d}
      />
      {variant !== "symbol" && (
        // Without the tagline below it, the name is centered on the symbol.
        <g
          transform={variant === "no-tagline" ? "translate(0 9.6)" : undefined}
        >
          <g className="logo-word">
            <path className="fill-ink" d={parts.distri.d} />
            <path
              className={`fill-azul ${halo ? "logo-halo" : ""}`}
              d={parts.lux.d}
            />
            {shine && (
              <>
                <defs>
                  <clipPath id="logo-word-clip">
                    <path d={parts.distri.d} />
                    <path d={parts.lux.d} />
                  </clipPath>
                  <linearGradient
                    id="logo-shine-band"
                    x1="0"
                    x2="1"
                    y1="0"
                    y2="0"
                  >
                    <stop offset="0" stopColor="white" stopOpacity="0" />
                    <stop offset="0.5" stopColor="white" stopOpacity="0.85" />
                    <stop offset="1" stopColor="white" stopOpacity="0" />
                  </linearGradient>
                </defs>
                <g clipPath="url(#logo-word-clip)">
                  <rect
                    className="logo-shine"
                    x="20"
                    y="0"
                    width="44"
                    height="64"
                    fill="url(#logo-shine-band)"
                  />
                </g>
              </>
            )}
          </g>
        </g>
      )}
      {variant === "full" && (
        <path className="fill-prata-forte" d={parts.tagline.d} />
      )}
    </svg>
  );
}
