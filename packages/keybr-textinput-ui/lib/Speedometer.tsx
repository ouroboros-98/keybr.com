import { type CSSProperties, memo, type ReactNode } from "react";

export type SpeedometerData = {
  readonly wpm: number | null;
  readonly targetWpm: number;
};

export const SPEEDOMETER_ASPECT_RATIO = 56 / 100;

const CX = 50;
const CY = 50;
const RADIUS = 44;
const TARGET_INNER_RADIUS = 32;
const TARGET_OUTER_RADIUS = 48;
const NEEDLE_LENGTH = 36;

export function getSpeedometerMaxWpm(targetWpm: number): number {
  if (targetWpm <= 100) {
    return 150;
  }
  // Scales continuously from 150 at 100 WPM, keeping 50% headroom above target.
  return targetWpm * 1.5;
}

export function getSpeedometerFill(wpm: number, targetWpm: number): string {
  const delta = wpm - targetWpm;
  if (delta < 0) {
    return "transparent";
  }
  const greenThreshold = targetWpm * 0.05;
  if (delta <= greenThreshold) {
    return "hsla(135, 65%, 50%, 0.32)";
  }
  const t = Math.min(1, (delta - greenThreshold) / 25);
  const hue = Math.round(135 - t * 85);
  const saturation = Math.round(65 + t * 20);
  const lightness = Math.round(50 + t * 2);
  const alpha = Number((0.32 + t * 0.08).toFixed(2));
  return `hsla(${hue}, ${saturation}%, ${lightness}%, ${alpha})`;
}

export const Speedometer = memo(function Speedometer({
  wpm,
  targetWpm,
}: {
  readonly wpm: number;
  readonly targetWpm: number;
}): ReactNode {
  const maxWpm = getSpeedometerMaxWpm(targetWpm);
  const wpmRatio = clamp01(wpm / maxWpm);
  const targetRatio = clamp01(targetWpm / maxWpm);
  const targetAngle = Math.PI * (1 - targetRatio);
  const targetCos = Math.cos(targetAngle);
  const targetSin = Math.sin(targetAngle);
  const targetX1 = CX + TARGET_INNER_RADIUS * targetCos;
  const targetY1 = CY - TARGET_INNER_RADIUS * targetSin;
  const targetX2 = CX + TARGET_OUTER_RADIUS * targetCos;
  const targetY2 = CY - TARGET_OUTER_RADIUS * targetSin;

  const fill = getSpeedometerFill(wpm, targetWpm);
  const needleDegrees = wpmRatio * 180;

  return (
    <svg
      viewBox="0 0 100 56"
      width="100%"
      height="100%"
      style={svgStyle}
      aria-hidden="true"
    >
      <path
        d={`M ${CX - RADIUS} ${CY} A ${RADIUS} ${RADIUS} 0 0 1 ${CX + RADIUS} ${CY} Z`}
        fill={fill}
        style={fillStyle}
      />
      <path
        d={`M ${CX - RADIUS} ${CY} A ${RADIUS} ${RADIUS} 0 0 1 ${CX + RADIUS} ${CY} Z`}
        fill="none"
        stroke="var(--textinput--hit__color)"
        strokeWidth={5}
        strokeLinejoin="round"
      />
      <line
        x1={targetX1}
        y1={targetY1}
        x2={targetX2}
        y2={targetY2}
        stroke="var(--Chart-threshold__color)"
        strokeWidth={7}
        strokeLinecap="round"
      />
      <g
        style={{
          ...needleGroupStyle,
          transform: `rotate(${needleDegrees}deg)`,
        }}
      >
        <line
          x1={CX}
          y1={CY}
          x2={CX - NEEDLE_LENGTH}
          y2={CY}
          stroke="var(--textinput-cursor__background-color)"
          strokeWidth={6}
          strokeLinecap="round"
        />
      </g>
      <circle
        cx={CX}
        cy={CY}
        r={5}
        fill="var(--textinput-cursor__background-color)"
      />
    </svg>
  );
});

function clamp01(value: number): number {
  return Math.max(0, Math.min(1, value));
}

const svgStyle = {
  display: "block",
  overflow: "visible",
} satisfies CSSProperties;

const fillStyle = {
  transition: "fill 150ms ease-out",
} satisfies CSSProperties;

const needleGroupStyle = {
  transformOrigin: `${CX}px ${CY}px`,
  transition: "transform 120ms ease-out",
} satisfies CSSProperties;
