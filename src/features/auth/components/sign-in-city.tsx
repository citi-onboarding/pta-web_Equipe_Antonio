import { useId } from "react";
import type { ReactNode } from "react";

/** The scene is drawn on a strip this high, from the sky to the near lane. */
const sceneHeight = 432;
/** Where the buildings stand and the road starts. */
const ground = 335;

const cityTile = 1708;
const lampTile = 426;
const laneTile = 128;

// The city never changes between visits, so its lights cannot come from
// Math.random. This is the usual 32-bit generator with a seed per building.
function randomFrom(seed: number) {
  let state = seed;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let mixed = Math.imul(state ^ (state >>> 15), 1 | state);
    mixed = (mixed + Math.imul(mixed ^ (mixed >>> 7), 61 | mixed)) ^ mixed;
    return ((mixed ^ (mixed >>> 14)) >>> 0) / 2 ** 32;
  };
}

function box(x: number, y: number, width: number, height: number) {
  return `M${x.toFixed(1)} ${y.toFixed(1)}h${width}v${height}h${-width}z`;
}

type Building = {
  x: number;
  width: number;
  top: number;
  facade: "wall" | "glass";
  /** How much of its darker side shows. */
  side: number;
  /** A smaller block on the roof, from its own left edge. */
  penthouse?: { x: number; width: number; height: number };
  /** Where the mast stands on the roof, and how tall it is. */
  antenna?: { x: number; height: number };
};

const buildings: Building[] = [
  { x: 0, width: 112, top: 113, facade: "glass", side: 23 },
  {
    x: 145,
    width: 96,
    top: 159,
    facade: "wall",
    side: 21,
    penthouse: { x: 14, width: 68, height: 23 },
  },
  { x: 293, width: 111, top: 98, facade: "wall", side: 19 },
  { x: 435, width: 74, top: 124, facade: "glass", side: 22 },
  {
    x: 563,
    width: 111,
    top: 64,
    facade: "wall",
    side: 21,
    penthouse: { x: 14, width: 82, height: 23 },
    antenna: { x: 55, height: 37 },
  },
  {
    x: 717,
    width: 97,
    top: 84,
    facade: "wall",
    side: 15,
    antenna: { x: 49, height: 37 },
  },
  {
    x: 848,
    width: 111,
    top: 65,
    facade: "glass",
    side: 17,
    antenna: { x: 55, height: 37 },
  },
  {
    x: 1006,
    width: 80,
    top: 171,
    facade: "wall",
    side: 18,
    penthouse: { x: 14, width: 50, height: 23 },
  },
  {
    x: 1136,
    width: 97,
    top: 102,
    facade: "wall",
    side: 19,
    antenna: { x: 49, height: 37 },
  },
  { x: 1272, width: 74, top: 134, facade: "glass", side: 21 },
  {
    x: 1380,
    width: 84,
    top: 178,
    facade: "wall",
    side: 14,
    penthouse: { x: 14, width: 56, height: 23 },
  },
  { x: 1543, width: 111, top: 170, facade: "wall", side: 21 },
];

const windowColumn = 12.75;
const windowRow = 15.6;

/** The windows of every building, joined in one path per kind of light. */
function drawWindows() {
  const lights = { off: "", pale: "", bright: "", warm: "", cool: "" };

  buildings.forEach(({ x, width, top, facade }, index) => {
    const random = randomFrom(index * 97 + 5);
    const columns = Math.floor((width - 8) / windowColumn);
    const lit = facade === "wall" ? 0.21 : 0.08;
    const dark = facade === "wall" ? 0.34 : 0;

    for (let y = top + 11; y < ground - 8; y += windowRow) {
      for (let column = 0; column < columns; column += 1) {
        const left = x + 7 + column * windowColumn;
        const chance = random();
        if (chance < lit) {
          const isWide = random() < 0.38 && column + 1 < columns;
          const color = random();
          const light =
            color < 0.34
              ? "bright"
              : color < 0.66
                ? "pale"
                : color < 0.83
                  ? "warm"
                  : "cool";
          lights[light] += box(left, y, isWide ? 17.5 : 7.5, 5);
          if (isWide) column += 1;
        } else if (chance < lit + dark) {
          lights.off += box(left, y, 7, 5);
        }
      }
    }
  });
  return lights;
}

/** The joints between the panes of the glass buildings. */
function drawPanes() {
  let columns = "";
  let floors = "";
  for (const { x, width, top, facade } of buildings) {
    if (facade !== "glass") continue;
    for (let left = x + windowColumn; left < x + width; left += windowColumn)
      columns += `M${left.toFixed(1)} ${top + 2}V${ground}`;
    for (let y = top + 13.5; y < ground; y += windowRow)
      floors += `M${x} ${y.toFixed(1)}h${width}`;
  }
  return { columns, floors };
}

const windows = drawWindows();
const panes = drawPanes();

// x, width and top of each distant block.
const distantBlocks = [
  [-12, 20, 102],
  [96, 49, 76],
  [134, 11, 186],
  [204, 92, 81],
  [262, 32, 170],
  [418, 18, 212],
  [531, 20, 167],
  [550, 14, 199],
  [690, 28, 183],
  [829, 20, 197],
  [976, 31, 213],
  [1003, 60, 79],
  [1080, 62, 190],
  [1180, 70, 92],
  [1246, 30, 200],
  [1330, 54, 84],
  [1440, 70, 130],
  [1510, 12, 82],
  [1521, 24, 179],
  [1640, 44, 120],
  [1676, 34, 190],
] as const;

const distantCity = distantBlocks
  .map(([x, width, top]) => box(x, top, width, ground - top))
  .join("");

type LayerProps = {
  name: "skyline" | "city" | "roadside" | "lanes";
  tile: number;
  copies: number;
  children: ReactNode;
  id: string;
};

/**
 * A drawing repeated side by side. It moves one copy to the left and starts
 * again, so the repetition cannot be seen.
 */
function Layer({ name, tile, copies, children, id }: LayerProps) {
  return (
    <svg
      viewBox={`0 0 ${tile * copies} ${sceneHeight}`}
      data-layer={name === "lanes" ? undefined : name}
      className={`scene-layer scene-${name}`}
    >
      <defs>
        <g id={id}>{children}</g>
      </defs>
      {/* One copy more on each side, for what crosses the edge of a tile. */}
      {Array.from({ length: copies + 2 }, (_, copy) => (
        <use key={copy} href={`#${id}`} x={(copy - 1) * tile} />
      ))}
    </svg>
  );
}

type GradientProps = {
  id: string;
  colors: readonly (readonly [
    offset: number,
    color: string,
    opacity?: number,
  ])[];
  horizontal?: boolean;
  /** Start and end in the drawing; without them, those of each shape. */
  span?: readonly [from: number, to: number];
};

/** Colors are the names of the theme's tokens. */
export function Gradient({ id, colors, horizontal, span }: GradientProps) {
  const [from, to] = span ?? [0, 1];
  return (
    <linearGradient
      id={id}
      gradientUnits={span ? "userSpaceOnUse" : undefined}
      x1={horizontal ? from : 0}
      x2={horizontal ? to : 0}
      y1={horizontal ? 0 : from}
      y2={horizontal ? 0 : to}
    >
      {colors.map(([offset, color, opacity]) => (
        <stop
          key={offset}
          offset={offset}
          stopColor={`var(--${color})`}
          stopOpacity={opacity}
        />
      ))}
    </linearGradient>
  );
}

function BuildingBlock({
  building: { x, width, top, facade, side, penthouse, antenna },
  fill,
}: {
  building: Building;
  fill: (name: "wall" | "glass" | "side" | "dusk") => string;
}) {
  const height = ground - top;
  const roof = top - (penthouse?.height ?? 0);
  const mast = x + (antenna?.x ?? 0);
  return (
    <>
      <rect
        x={x + width}
        y={top + 8}
        width={side}
        height={height - 8}
        fill={fill("side")}
      />
      {antenna && (
        <>
          <path
            d={`M${mast} ${roof}v${-antenna.height}`}
            className="stroke-cena-metal"
            strokeWidth="1.8"
          />
          <circle
            cx={mast}
            cy={roof - antenna.height}
            r="4.6"
            className="fill-sinal"
            opacity="0.25"
          />
          <circle
            cx={mast}
            cy={roof - antenna.height}
            r="2.7"
            className="fill-sinal"
          />
        </>
      )}
      {!antenna && (
        <path
          d={
            box(x + width * 0.11, top - 7, 19, 7) +
            box(x + width * 0.72, top - 4, 14, 4)
          }
          className="fill-cena-lado"
        />
      )}
      {penthouse && (
        <>
          <rect
            x={x + penthouse.x}
            y={roof}
            width={penthouse.width}
            height={penthouse.height}
            fill={fill("wall")}
          />
          <path
            d={box(x + penthouse.x, roof, penthouse.width, 1.5)}
            className="fill-cena-metal"
          />
        </>
      )}
      <rect x={x} y={top} width={width} height={height} fill={fill(facade)} />
      {facade === "glass" && (
        <>
          <path
            d={`M${x + width * 0.36} ${top}h${width * 0.2}L${x + width * 0.28} ${ground - 40}h${-width * 0.2}zM${x + width * 0.82} ${top + 30}h${width * 0.12}L${x + width * 0.6} ${ground - 60}h${-width * 0.12}z`}
            className="fill-azul"
            opacity="0.11"
          />
          <rect
            x={x}
            y={top}
            width={width}
            height={height}
            fill={fill("dusk")}
          />
        </>
      )}
      <path d={box(x, top, width, 1.5)} className="fill-cena-metal" />
      <path
        d={box(x, top, 1, height)}
        className="fill-cena-metal"
        opacity="0.45"
      />
    </>
  );
}

type WarehouseProps = { x: number; width: number; wall: string };

function Warehouse({ x, width, wall }: WarehouseProps) {
  const eave = 265;
  const doors = Array.from(
    { length: Math.round((width - 20) / 57) },
    (_, door) => x + 20 + door * 56.5,
  );
  let ribs = "";
  for (let left = x + 4; left < x + width; left += 4.3)
    ribs += `M${left.toFixed(1)} ${eave}V${ground}`;
  return (
    <>
      <rect x={x} y={eave} width={width} height={ground - eave} fill={wall} />
      <path d={ribs} className="stroke-palco" strokeWidth="0.6" opacity="0.5" />
      <path
        d={`M${x - 3} ${eave}L${x + 11} 256.5H${x + width - 11}L${x + width + 3} ${eave}z`}
        className="fill-cena-telhado"
      />
      <path d={box(x + 12, 277, width - 24, 2.5)} className="fill-cena-metal" />
      {doors.map((left) => (
        <g key={left}>
          <rect
            x={left}
            y="299"
            width="34.5"
            height={ground - 299}
            className="fill-palco stroke-cena-metal"
            strokeWidth="0.9"
          />
          <path
            d={`M${left} 308.5h34.5M${left} 317.5h34.5M${left} 326.5h34.5`}
            className="stroke-cena-metal"
            strokeWidth="0.8"
            opacity="0.5"
          />
          <rect
            x={left + 11.5}
            y="293.5"
            width="12"
            height="2.4"
            rx="1"
            className="fill-farol"
            opacity="0.8"
          />
        </g>
      ))}
    </>
  );
}

/** Everything the truck passes by. */
export function SignInCity() {
  const id = useId();
  const fill = (name: string) => `url(#${id}-${name})`;

  return (
    <>
      <svg width="0" height="0" className="absolute">
        <defs>
          <Gradient
            id={`${id}-distance`}
            span={[70, ground]}
            colors={[
              [0, "cena-longe"],
              [1, "cena-nevoa"],
            ]}
          />
          <Gradient
            id={`${id}-wall`}
            colors={[
              [0, "cena-predio"],
              [0.6, "cena-predio-meio"],
              [1, "cena-predio-base"],
            ]}
          />
          <Gradient
            id={`${id}-glass`}
            horizontal
            colors={[
              [0, "cena-vidro"],
              [0.5, "cena-predio"],
              [1, "cidade-longe"],
            ]}
          />
          <Gradient
            id={`${id}-dusk`}
            colors={[
              [0, "cidade-longe", 0],
              [1, "cidade-longe", 0.8],
            ]}
          />
          <Gradient
            id={`${id}-side`}
            colors={[
              [0, "cena-lado"],
              [1, "estrada"],
            ]}
          />
          <Gradient
            id={`${id}-warehouse`}
            span={[265, ground]}
            colors={[
              [0, "cidade-perto"],
              [1, "cidade-longe"],
            ]}
          />
          <Gradient
            id={`${id}-light`}
            span={[131, ground]}
            colors={[
              [0, "farol", 0.04],
              [0.35, "farol", 0.05],
              [1, "farol", 0.01],
            ]}
          />
          <Gradient
            id={`${id}-asphalt`}
            span={[ground, sceneHeight]}
            colors={[
              [0, "cidade-longe"],
              [0.22, "estrada"],
              [1, "estrada"],
            ]}
          />
        </defs>
      </svg>

      <Layer name="skyline" tile={cityTile} copies={3} id={`${id}-skyline`}>
        <path d={distantCity} fill={fill("distance")} />
      </Layer>

      <Layer name="city" tile={cityTile} copies={3} id={`${id}-city`}>
        {buildings.map((building) => (
          <BuildingBlock key={building.x} building={building} fill={fill} />
        ))}
        <path
          d={panes.columns}
          className="stroke-palco"
          strokeWidth="0.9"
          opacity="0.5"
        />
        <path
          d={panes.floors}
          className="stroke-palco"
          strokeWidth="1.5"
          opacity="0.7"
        />
        <path d={windows.off} className="fill-cena-metal" opacity="0.16" />
        <path d={windows.pale} className="fill-farol" opacity="0.4" />
        <path d={windows.bright} className="fill-farol" opacity="0.64" />
        <path d={windows.warm} className="fill-cena-janela" opacity="0.58" />
        <path d={windows.cool} className="fill-energia" opacity="0.5" />
        <Warehouse x={-5} width={124} wall={fill("warehouse")} />
        <Warehouse x={340} width={140} wall={fill("warehouse")} />
        <Warehouse x={804} width={197} wall={fill("warehouse")} />
        <Warehouse x={1230} width={140} wall={fill("warehouse")} />
      </Layer>

      <div data-layer="road">
        <svg
          viewBox={`0 0 1 ${sceneHeight}`}
          preserveAspectRatio="none"
          className="scene-ground"
        >
          <rect
            y={ground}
            width="1"
            height={sceneHeight - ground}
            fill={fill("asphalt")}
          />
        </svg>
        <Layer name="lanes" tile={laneTile} copies={20} id={`${id}-lanes`}>
          <rect
            x="34"
            y="387"
            width="62"
            height="6"
            rx="3"
            className="fill-line-forte"
            opacity="0.8"
          />
        </Layer>
      </div>

      <Layer name="roadside" tile={lampTile} copies={7} id={`${id}-roadside`}>
        {[139, 352].map((x) => (
          <path
            key={x}
            d={box(x, 345, 2.8, 33)}
            className="fill-cena-metal"
            opacity="0.25"
          />
        ))}
        <path d="M106 131h27l53 204H38z" fill={fill("light")} />
        <path d={box(0, 333.5, lampTile, 1.5)} className="fill-cena-metal" />
        {Array.from({ length: 6 }, (_, post) => (
          <path
            key={post}
            d={box(9 + post * (lampTile / 6), 320, 3, 14)}
            className="fill-cena-metal"
            opacity="0.7"
          />
        ))}
        <path d={box(0, 315, lampTile, 5.5)} className="fill-cena-metal" />
        <path
          d="M66 335V140Q66 120.5 86 120.5h22"
          fill="none"
          className="stroke-cena-metal"
          strokeWidth="3.6"
        />
        <ellipse
          cx="120"
          cy="122"
          rx="22.5"
          ry="11"
          className="fill-farol"
          opacity="0.16"
        />
        <rect
          x="104"
          y="116.5"
          width="23.5"
          height="5"
          rx="2"
          className="fill-cena-metal"
        />
        <rect
          x="106"
          y="120"
          width="21"
          height="2.8"
          rx="1.2"
          className="fill-ink"
        />
      </Layer>
    </>
  );
}
