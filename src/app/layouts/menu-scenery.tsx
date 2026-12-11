const hill =
  "M-146-700V-90C-146-50-116-34-106 24-98 62-106 88-92 113-76 143-46 146-20 136 2 127 30 108 80 104H700V-700Z";
const ridge =
  "M-60-110C-30-160 30-178 75-158 115-140 150-60 142 10 136 70 105 90 100 150 60 200-80 200-120 100-150 20-100-60-60-110Z";
const rings = [1, 0.88, 0.76, 0.65, 0.54, 0.43, 0.32, 0.21, 0.12];

function ContourLines({ d }: { d: string }) {
  return rings.map((scale) => (
    <path
      key={scale}
      d={d}
      transform={`scale(${scale})`}
      vectorEffect="non-scaling-stroke"
    />
  ));
}

function Stop({ x, y }: { x: number; y: number }) {
  return (
    <>
      <circle className="fill-energia-halo" cx={x} cy={y} r="7" />
      <circle className="fill-energia" cx={x} cy={y} r="4" />
    </>
  );
}

/** The prototype's map behind the menu: contour lines and a delivery route. */
export function MenuScenery() {
  return (
    <div
      aria-hidden="true"
      className="menu-glow pointer-events-none absolute inset-0 overflow-hidden"
    >
      <svg
        viewBox="0 0 232 200"
        width="232"
        height="200"
        className="stroke-line/60 absolute top-0 right-0 fill-none"
      >
        <g transform="translate(218 55)">
          <ContourLines d={hill} />
        </g>
      </svg>
      <svg
        viewBox="0 0 232 310"
        width="232"
        height="310"
        className="absolute bottom-0 left-0"
      >
        <g transform="translate(6 175)" className="stroke-line/60 fill-none">
          <ContourLines d={ridge} />
        </g>
        <path
          className="menu-route stroke-azul fill-none"
          strokeWidth="1.5"
          strokeDasharray="4 4"
          d="M46 43C46 78 62 86 100 96 138 107 160 122 164 149 167 178 148 186 130 199 100 214 60 224 48 254"
        />
        <Stop x={46} y={43} />
        <Stop x={164} y={149} />
      </svg>
    </div>
  );
}
