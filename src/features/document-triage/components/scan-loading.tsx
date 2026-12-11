import { useEffect, useState } from "react";
import type { CSSProperties } from "react";

import logoPaths from "@/shared/assets/brand/logo-paths.json";

import { SCAN_DURATION_MS } from "../lib/scan-duration";

// Text lines of the mini document: width as a share of the page.
const lines = [
  { w: 30, tone: "strong" },
  { w: 62, tone: "accent" },
  { w: 84 },
  { w: 58 },
  { w: 74, tone: "strong", gap: true },
  { w: 84 },
  { w: 66 },
  { w: 80 },
  { w: 50 },
  { w: 36, gap: true },
  { w: 70 },
] as const;

/** A miniature of the DistriLux truck, facing right, wheels on the bar. */
function MiniTruck() {
  const { parts } = logoPaths.distrilux;
  return (
    <svg
      viewBox="0 0 104 32"
      width="91"
      height="28"
      preserveAspectRatio="xMidYMax meet"
      className="scan-truck-art"
      aria-hidden="true"
    >
      <g className="scan-dust" strokeLinecap="round" strokeWidth="1.4">
        <path d="M2 14H12" className="stroke-prata" opacity="0.6" />
        <path d="M5 19H14" className="stroke-prata" opacity="0.45" />
        <path d="M1 24H10" className="stroke-prata" opacity="0.3" />
      </g>
      <g transform="translate(16 0)">
        <ellipse
          cx="42"
          cy="31.6"
          rx="40"
          ry="1"
          className="fill-black"
          opacity="0.28"
        />
        <path
          d="M78 22L96 17V27L78 24z"
          className="fill-farol"
          opacity="0.22"
        />
        <g className="scan-body">
          <rect
            x="2"
            y="25"
            width="76"
            height="3"
            rx="1"
            className="fill-chassi"
          />
          <rect
            x="2"
            y="3"
            width="54"
            height="22"
            rx="2"
            className="fill-bau stroke-bau-borda"
            strokeWidth="0.8"
          />
          <g transform="translate(7 10.5) scale(0.155)">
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
          <path
            d="M58 9H69Q72.5 9 74.5 12.5L78.5 19Q79.5 20.5 79.5 22V26H58z"
            className="fill-cabine"
          />
          <path
            d="M61 11.5H68.5Q70.3 11.5 71.6 14L73.6 17.5H61z"
            className="fill-vidro"
          />
          <path
            d="M58 9H69Q72.5 9 74.5 12.5"
            fill="none"
            strokeWidth="0.8"
            className="stroke-azul-bg"
            opacity="0.7"
          />
          <rect
            x="77"
            y="20"
            width="3"
            height="2.6"
            rx="1"
            className="fill-farol"
          />
          <rect
            x="77"
            y="24"
            width="3.4"
            height="2"
            rx="0.8"
            className="fill-prata"
          />
        </g>
        {[11, 20, 68].map((cx) => (
          <g key={cx} className="scan-wheel">
            <circle cx={cx} cy="28" r="4" className="fill-pneu" />
            <circle cx={cx} cy="28" r="1.8" className="fill-prata" />
            <path
              d={`M${cx - 3} 28H${cx + 3}M${cx} 25V31`}
              strokeWidth="0.7"
              className="stroke-chassi"
            />
          </g>
        ))}
      </g>
    </svg>
  );
}

/**
 * The loading state of the triage: a document inside scanner corners, a light
 * line sweeping up and down, the file name and a bar with the truck at the tip
 * of its fill. The bar fills in SCAN_DURATION_MS with the truck in sync; if the
 * answer takes longer it stays full and shimmers. The progress is not
 * measured, so the bar is indeterminate to assistive tech. With reduced motion
 * the sweep and the truck rest, and the bar fills without travel.
 */
export function ScanLoading({ fileName }: { fileName?: string }) {
  // After the bar is full, a slow answer keeps it full with a soft shimmer.
  const [waiting, setWaiting] = useState(false);
  useEffect(() => {
    const timer = setTimeout(() => setWaiting(true), SCAN_DURATION_MS);
    return () => clearTimeout(timer);
  }, []);

  return (
    <div
      className="scan-loading mt-3 w-full"
      data-phase={waiting ? "waiting" : "scanning"}
      style={{ "--scan-duration": `${SCAN_DURATION_MS}ms` } as CSSProperties}
    >
      <div
        role="progressbar"
        aria-label="Analisando o documento"
        className="scan-loading-card"
      >
        <div className="scan-frame" aria-hidden="true">
          <span className="scan-corner scan-corner-tl" />
          <span className="scan-corner scan-corner-tr" />
          <span className="scan-corner scan-corner-bl" />
          <span className="scan-corner scan-corner-br" />
          <div className="scan-doc" data-testid="scan-document">
            {lines.map((line, index) => (
              <span
                key={index}
                className={`scan-line${"tone" in line ? ` scan-line-${line.tone}` : ""}${"gap" in line ? "mt-2" : ""}`}
                style={{ width: `${line.w}%` }}
              />
            ))}
            <span className="scan-sweep" data-testid="scan-sweep" />
          </div>
        </div>
        {fileName ? (
          <p className="text-ink-muted max-w-full text-center text-sm break-words">
            {fileName}
          </p>
        ) : null}
        <div className="scan-track" aria-hidden="true">
          <span className="scan-truck" data-testid="scan-truck">
            <MiniTruck />
          </span>
          <span className="scan-bar-rail">
            <span className="scan-bar" data-testid="scan-bar" />
          </span>
        </div>
      </div>
      <p role="status" aria-live="polite" className="text-ink mt-2 font-medium">
        Analisando o documento…
      </p>
    </div>
  );
}
