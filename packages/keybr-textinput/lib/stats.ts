import { Histogram } from "./histogram.ts";
import { type Step } from "./textinput.ts";

export type Stats = {
  readonly time: number;
  readonly speed: number;
  readonly length: number;
  readonly errors: number;
  readonly accuracy: number;
  readonly histogram: Histogram;
};

export function makeStats(steps: readonly Step[]): Stats {
  if (steps.length >= 2) {
    const { timeStamp: startedAt } = steps.at(0)!;
    const { timeStamp: endedAt } = steps.at(-1)!;
    const { length } = steps;
    const time = Math.round(endedAt - startedAt);
    const speed = computeSpeed(length, time);
    const errors = countErrors(steps);
    const accuracy = (length - errors) / length;
    return {
      time,
      speed,
      length,
      errors,
      accuracy,
      histogram: Histogram.from(steps.slice(1)), // The trigger step is ignored.
    };
  } else {
    return {
      time: 0,
      speed: 0,
      length: 0,
      errors: 0,
      accuracy: 0,
      histogram: Histogram.empty,
    };
  }
}

export function countErrors(steps: readonly Step[]): number {
  let errors = 0;
  for (const item of steps) {
    if (item.typo) {
      errors += 1;
    }
  }
  return errors;
}

export function computeSpeed(length: number, time: number): number {
  return time > 0 ? (length / (time / 1000)) * 60 : 0;
}

export const LIVE_WPM_MIN_STEPS = 5;

export function computeLiveWpm(
  steps: readonly Step[],
  windowSize = 20,
): number | null {
  if (steps.length < LIVE_WPM_MIN_STEPS) {
    return null;
  }
  const startIndex = Math.max(0, steps.length - windowSize);
  const startedAt = steps[startIndex].timeStamp;
  const endedAt = steps[steps.length - 1].timeStamp;
  const elapsed = endedAt - startedAt;
  if (elapsed <= 0) {
    return null;
  }
  const chars = steps.length - 1 - startIndex;
  // 1 WPM = 5 CPM, so (chars / seconds) * (60 / 5) = (chars / seconds) * 12.
  return (chars / (elapsed / 1000)) * 12;
}
