import { useId } from "react";

import logoPaths from "@/shared/assets/brand/logo-paths.json";

import { Gradient } from "./sign-in-city";

const wheels = ["rear", "middle", "front"] as const;

// The truck's drawing, its wheels and its headlight share this box.
const view = { x: 500, y: 90, width: 2430, height: 435 };
const viewBox = `${view.x} ${view.y} ${view.width} ${view.height}`;

function Wheel({ place }: { place: (typeof wheels)[number] }) {
  return (
    <svg
      viewBox="-53 -53 106 106"
      className={`scene-wheel scene-wheel-${place}`}
    >
      <circle r="53" className="fill-pneu" />
      <circle
        r="49"
        fill="none"
        strokeWidth="2"
        className="stroke-line-forte"
        opacity="0.5"
      />
      <circle r="35" className="fill-bau" opacity="0.82" />
      <circle
        r="33"
        fill="none"
        strokeWidth="3"
        className="stroke-ink"
        opacity="0.45"
      />
      {[0, 60, 120, 180, 240, 300].map((angle) => (
        <circle
          key={angle}
          cy="-21"
          r="7"
          transform={`rotate(${angle})`}
          className="fill-chassi"
        />
      ))}
      <circle r="11" className="fill-chassi" />
      <circle r="6" className="fill-prata" />
    </svg>
  );
}

/** The DistriLux truck, with the light and the wind around it. */
export function SignInTruck() {
  const id = useId();
  const fill = (name: string) => `url(#${id}-${name})`;
  const { parts } = logoPaths.distrilux;

  return (
    <>
      <div className="scene-truck">
        <span className="scene-wind scene-wind-top" />
        <span className="scene-wind scene-wind-middle" />
        <span className="scene-wind scene-wind-bottom" />
        <svg viewBox={viewBox} className="scene-truck-part">
          <defs>
            <Gradient
              id={`${id}-beam`}
              horizontal
              span={[1683, 2800]}
              colors={[
                [0, "farol", 0.44],
                [0.5, "farol", 0.25],
                [1, "farol", 0],
              ]}
            />
          </defs>
          <path d="M1680 334L2800 232V480L1680 357z" fill={fill("beam")} />
          <ellipse
            cx="1115"
            cy="503"
            rx="620"
            ry="13"
            className="fill-black"
            opacity="0.6"
          />
        </svg>
      </div>

      <span className="scene-pulse" />

      <div data-layer="truck" className="scene-truck">
        <svg viewBox={viewBox} className="scene-truck-part scene-truck-body">
          <defs>
            <Gradient
              id={`${id}-trailer`}
              colors={[
                [0, "ink"],
                [0.45, "bau"],
                [1, "bau-borda"],
              ]}
            />
            <Gradient
              id={`${id}-cab`}
              span={[110, 425]}
              colors={[
                [0, "cabine"],
                [0.35, "cena-cabine"],
                [0.65, "marca-azul"],
                [1, "cena-cabine-sombra"],
              ]}
            />
            <Gradient
              id={`${id}-window`}
              colors={[
                [0, "cena-metal"],
                [0.5, "vidro"],
                [1, "cidade-longe"],
              ]}
            />
          </defs>

          {/* Chassis, tank and mud flap. */}
          <path d="M545 380H1640V422H545z" className="fill-chassi" />
          <rect
            x="902"
            y="404"
            width="348"
            height="52"
            rx="9"
            className="fill-cidade-perto"
          />
          <path
            d="M918 421H1236M918 439H1236"
            strokeWidth="3"
            className="stroke-line-forte"
            opacity="0.5"
          />
          <circle cx="662" cy="443" r="60" className="fill-chassi" />
          <circle cx="802" cy="443" r="60" className="fill-chassi" />

          {/* Trailer. */}
          <path d="M535 97H1373V387H535z" className="fill-prata" />
          <path d="M547 97H1361V364H547z" fill={fill("trailer")} />
          <path d="M547 97H1361V103H547z" className="fill-ink" />
          <path d="M547 362H1361V371H547z" className="fill-cena-metal" />
          <path d="M535 97H547V387H535z" className="fill-line-forte" />
          <path
            d="M594 115V360M653 115V360M713 115V360M772 115V360M832 115V360M892 115V360M951 115V360M1011 115V360M1071 115V360M1130 115V360M1190 115V360M1250 115V360M1310 115V360"
            strokeWidth="2.5"
            className="stroke-prata"
            opacity="0.75"
          />
          <rect
            x="534"
            y="334"
            width="13"
            height="42"
            rx="3"
            className="fill-sinal"
          />
          <circle cx="960" cy="387" r="6.5" className="fill-warn" />
          <g transform="translate(646 162.4) scale(2.2)">
            <g className="fill-prata-forte">
              {parts.linhas.rects.map(([x, y, width, height, rx]) => (
                <rect
                  key={y}
                  x={x}
                  y={y}
                  width={width}
                  height={height}
                  rx={rx}
                />
              ))}
            </g>
            <path
              className="fill-marca-azul"
              fillRule="evenodd"
              d={parts.simbolo.d}
            />
            <g transform="translate(0 9.6)">
              <path className="fill-marca-tinta" d={parts.distri.d} />
              <path className="fill-marca-azul" d={parts.lux.d} />
            </g>
          </g>

          {/* Cab. */}
          <path
            d="M1391 134Q1408 116 1436 110Q1500 104 1546 131Q1600 162 1622 222L1634 254Q1640 268 1652 276Q1686 304 1686 346V388L1640 424H1391z"
            fill={fill("cab")}
          />
          <path
            d="M1391 134Q1408 116 1436 110Q1500 104 1546 131L1560 141Q1480 130 1391 146z"
            className="fill-marca-azul"
          />
          <path
            d="M1546 131Q1600 162 1622 222L1634 254L1612 232Q1580 160 1530 138z"
            className="fill-azul"
            opacity="0.45"
          />
          <path
            d="M1403 158V402"
            strokeWidth="3"
            className="stroke-azul"
            opacity="0.5"
          />
          <path
            d="M1467 154V410M1474 301H1642"
            fill="none"
            strokeWidth="3"
            className="stroke-marca-tinta"
            opacity="0.6"
          />
          <path
            d="M1480 162H1540Q1586 186 1622 278H1480z"
            fill={fill("window")}
          />
          <path
            d="M1497 162h22l-28 116h-11v-46zM1532 162l10 2l-32 114h-8z"
            className="fill-ink"
            opacity="0.12"
          />
          <path d="M1612 232h28v46q-18 4-18-4z" className="fill-chassi" />
          <rect
            x="1489"
            y="318"
            width="38"
            height="10"
            rx="4"
            className="fill-farol"
            opacity="0.85"
          />
          <path
            d="M1622 387H1686V418Q1686 426 1678 426H1622z"
            className="fill-chassi"
          />
          <path d="M1637 331L1686 343V358L1638 350z" className="fill-ink" />
          <path
            d="M1641 367L1681 372"
            strokeWidth="5"
            strokeLinecap="round"
            className="stroke-energia"
          />
          <circle cx="1407" cy="404" r="6.5" className="fill-warn" />
          <circle cx="1547" cy="443" r="57" className="fill-chassi" />
        </svg>
        {wheels.map((place) => (
          <Wheel key={place} place={place} />
        ))}
      </div>
    </>
  );
}
