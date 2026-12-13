import {
  Attr,
  type Char,
  type LineList,
  type TextDisplaySettings,
} from "@keybr/textinput";
import { clsx } from "clsx";
import {
  type CSSProperties,
  memo,
  type ReactNode,
  useLayoutEffect,
  useRef,
} from "react";
import { renderChars } from "./chars.tsx";
import { Cursor } from "./Cursor.tsx";
import { type SpeedometerData } from "./Speedometer.tsx";
import { textItemStyle } from "./styles.ts";
import * as lineStyles from "./TextLines.module.less";
import { type TextLineSize } from "./TextLines.tsx";
import * as styles from "./WordWindow.module.less";

// The surrounding words are 25% smaller than the current word (1 / 1.25).
const SIDE_SCALE = 0.8;
const PREV_OPACITY = 0.6;
const NEXT_OPACITY = 0.35;

type Role = "prev" | "current" | "next";

type Placement = {
  readonly x: number;
  readonly scale: number;
  readonly opacity: number;
};

export const WordWindow = memo(function WordWindow({
  settings,
  lines,
  size = "X0",
  cursor,
  focus,
  speedometer,
}: {
  readonly settings: TextDisplaySettings;
  readonly lines: LineList;
  readonly size?: TextLineSize;
  readonly cursor: boolean;
  readonly focus: boolean;
  readonly speedometer?: SpeedometerData | null;
}): ReactNode {
  const words = splitWords(lines.lines.flatMap(({ chars }) => chars));
  const current = findCurrentWord(words);
  const refs = useRef(new Map<number, HTMLElement>());
  const placements = useRef<Map<number, Placement> | null>(null);
  const { wordWindowDuration: duration } = settings;

  useLayoutEffect(() => {
    const next = new Map<number, Placement>();
    for (const [index, element] of refs.current) {
      next.set(index, {
        x: element.offsetLeft + element.offsetWidth / 2,
        scale: getScale(index, current),
        opacity: getOpacity(index, current),
      });
    }
    const prev = placements.current;
    placements.current = next;
    if (prev == null || duration <= 0) {
      return;
    }
    for (const [index, element] of refs.current) {
      const from = prev.get(index);
      const to = next.get(index)!;
      if (typeof element.animate !== "function") {
        continue;
      }
      if (from != null) {
        if (from.x === to.x && from.scale === to.scale) {
          continue;
        }
        element.animate(
          [
            {
              transform: `translateX(${from.x - to.x}px) scale(${from.scale})`,
              opacity: from.opacity,
            },
            { transform: `scale(${to.scale})`, opacity: to.opacity },
          ],
          { duration, easing: "ease-out" },
        );
      } else if (index > current) {
        element.animate([{ opacity: 0 }, { opacity: to.opacity }], {
          duration,
          easing: "ease-out",
        });
      }
    }
  });

  if (words.length === 0) {
    return null;
  }

  const visible: { index: number; role: Role }[] = [];
  if (current > 0) {
    visible.push({ index: current - 1, role: "prev" });
  }
  visible.push({ index: current, role: "current" });
  if (current < words.length - 1) {
    visible.push({ index: current + 1, role: "next" });
  }

  const children = (
    <div
      className={clsx(
        styles.root,
        focus ? lineStyles.focus : lineStyles.blur,
        size === "X0" && lineStyles.size_X0,
        size === "X1" && lineStyles.size_X1,
        size === "X2" && lineStyles.size_X2,
        size === "X3" && lineStyles.size_X3,
      )}
      style={settings.font.cssProperties}
      dir={settings.language.direction}
    >
      {visible.map(({ index, role }) => (
        <div
          key={index}
          ref={(element) => {
            if (element != null) {
              refs.current.set(index, element);
            } else {
              refs.current.delete(index);
            }
          }}
          className={clsx(styles.word, styles[role])}
          style={wordStyle(index, current)}
        >
          <span style={textItemStyle}>
            {renderChars(settings, words[index])}
          </span>
        </div>
      ))}
    </div>
  );
  return cursor ? (
    <Cursor settings={settings} speedometer={speedometer}>
      {children}
    </Cursor>
  ) : (
    children
  );
});

function wordStyle(index: number, current: number): CSSProperties {
  return {
    transform: `scale(${getScale(index, current)})`,
    opacity: getOpacity(index, current),
  };
}

function getScale(index: number, current: number): number {
  return index === current ? 1 : SIDE_SCALE;
}

function getOpacity(index: number, current: number): number {
  return index === current ? 1 : index < current ? PREV_OPACITY : NEXT_OPACITY;
}

/**
 * Splits characters into words. Whitespace following a word belongs to
 * that word, so the window advances when the space key is pressed.
 */
export function splitWords(chars: readonly Char[]): Char[][] {
  const words: Char[][] = [];
  let word: Char[] = [];
  let ws = false;
  for (const char of chars) {
    const space =
      char.codePoint === 0x0009 ||
      char.codePoint === 0x000a ||
      char.codePoint === 0x0020;
    if (ws && !space && word.length > 0) {
      words.push(word);
      word = [];
    }
    ws = space;
    word.push(char);
  }
  if (word.length > 0) {
    words.push(word);
  }
  return words;
}

function findCurrentWord(words: readonly (readonly Char[])[]): number {
  const index = words.findIndex((word) =>
    word.some(({ attrs }) => attrs === Attr.Cursor),
  );
  return index >= 0 ? index : Math.max(0, words.length - 1);
}
