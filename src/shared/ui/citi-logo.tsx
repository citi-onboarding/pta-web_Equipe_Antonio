import logoPaths from "@/shared/assets/brand/logo-paths.json";

type CitiLogoProps = {
  className?: string;
};

/** The logo of who made the portal, in the text color. */
export function CitiLogo({ className }: CitiLogoProps) {
  const { parts, viewBox } = logoPaths.citi;
  return (
    <svg
      viewBox={viewBox.join(" ")}
      role="img"
      aria-label="CITi"
      fill="currentColor"
      className={className}
    >
      {Object.entries(parts).map(([name, { d }]) => (
        <path key={name} d={d} />
      ))}
    </svg>
  );
}
