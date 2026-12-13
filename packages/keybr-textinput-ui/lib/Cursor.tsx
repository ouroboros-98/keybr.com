import {
  CaretMovementStyle,
  CaretShapeStyle,
  type TextDisplaySettings,
} from "@keybr/textinput";
import {
  Component,
  createRef,
  type CSSProperties,
  type ReactNode,
} from "react";
import { findCursor } from "./chars.tsx";
import {
  Speedometer,
  SPEEDOMETER_ASPECT_RATIO,
  type SpeedometerData,
} from "./Speedometer.tsx";
import { getCursorStyle } from "./styles.ts";

export class Cursor extends Component<{
  readonly settings: TextDisplaySettings;
  readonly speedometer?: SpeedometerData | null;
  readonly children: ReactNode;
}> {
  readonly #containerRef = createRef<HTMLDivElement>();
  readonly #cursorRef = createRef<HTMLSpanElement>();
  readonly #speedometerRef = createRef<HTMLSpanElement>();
  #initial = true;
  #speedometerVisible = false;
  #animation: Animation | null = null;
  #speedometerAnimation: Animation | null = null;

  override componentDidMount() {
    this.#position();
  }

  override componentDidUpdate() {
    this.#position();
  }

  override componentWillUnmount() {
    if (this.#animation != null) {
      this.#animation.cancel();
    }
    if (this.#speedometerAnimation != null) {
      this.#speedometerAnimation.cancel();
    }
  }

  #position() {
    const container = this.#containerRef.current;
    const cursor = this.#cursorRef.current;
    if (container != null && cursor != null) {
      const char = findCursor(container);
      if (char != null) {
        this.#move(cursor, char);
      } else {
        this.#hide(cursor);
      }
    }
  }

  #move(cursor: HTMLElement, char: HTMLElement) {
    const {
      caretShapeStyle,
      caretMovementStyle,
      language: { direction },
    } = this.props.settings;

    const { style } = cursor;

    const from = window.getComputedStyle(char);
    style.fontFamily = from.fontFamily;
    style.fontSize = from.fontSize;
    style.fontStyle = from.fontStyle;
    style.fontWeight = from.fontWeight;
    style.fontVariant = from.fontVariant;
    style.fontKerning = from.fontKerning;
    style.lineHeight = from.lineHeight;

    // Transformed ancestors become offset parents, so sum the offsets up to the container.
    const container = this.#containerRef.current!;
    const x = offsetWithin(char, container, "offsetLeft");
    const y = offsetWithin(char.parentElement!, container, "offsetTop");
    const w = char.offsetWidth;
    const h = char.parentElement!.offsetHeight;

    let left: number;
    let top: number;

    switch (caretShapeStyle) {
      case CaretShapeStyle.Block:
        cursor.textContent = char.textContent;
        style.display = "block";
        style.borderWidth = "";
        style.width = "";
        style.height = "";
        left = x;
        top = y;
        break;

      case CaretShapeStyle.Box:
        cursor.textContent = "";
        style.display = "block";
        style.borderWidth = "1px";
        style.width = `${w + 4}px`;
        style.height = `${h + 4}px`;
        left = x - 2;
        top = y - 2;
        break;

      case CaretShapeStyle.Line:
        cursor.textContent = "";
        style.display = "block";
        style.borderWidth = "";
        style.width = "2px";
        style.height = `${h}px`;
        switch (direction) {
          case "ltr":
            left = x - 2;
            break;
          case "rtl":
            left = x + w;
            break;
        }
        top = y;
        break;

      case CaretShapeStyle.Underline:
        cursor.textContent = "";
        style.display = "block";
        style.borderWidth = "";
        style.width = `${w}px`;
        style.height = "2px";
        left = x;
        top = y + h - 2;
        break;
    }

    const fromLeft = cursor.offsetLeft;
    const fromTop = cursor.offsetTop;

    style.left = `${left}px`;
    style.top = `${top}px`;

    if (this.#initial || caretMovementStyle !== CaretMovementStyle.Smooth) {
      if (this.#animation != null) {
        this.#animation.cancel();
        this.#animation = null;
      }
    } else {
      if (this.#animation != null) {
        this.#animation.cancel();
        this.#animation = null;
      } else {
        this.#animation = cursor.animate(
          [
            {
              left: `${fromLeft}px`,
              top: `${fromTop}px`,
            },
            {
              left: `${left}px`,
              top: `${top}px`,
            },
          ],
          {
            duration: wpmToDuration(120),
            iterations: 1,
            easing: "linear",
          },
        );
        const clear = () => {
          this.#animation = null;
        };
        this.#animation.onfinish = clear;
        this.#animation.oncancel = clear;
        this.#animation.onremove = clear;
      }
    }

    const gauge = this.#speedometerRef.current;
    if (gauge != null) {
      const gaugeStyle = gauge.style;
      const gaugeWidth = Math.round(w * 1.5);
      const gaugeHeight = Math.max(
        1,
        Math.round(gaugeWidth * SPEEDOMETER_ASPECT_RATIO),
      );
      const gaugeGap =
        Math.max(8, Math.round(h * 0.2)) +
        (caretShapeStyle === CaretShapeStyle.Box ? 2 : 0);
      const gaugeLeft = Math.round(x - (gaugeWidth - w) / 2);
      const gaugeTop = y + h + gaugeGap;
      const fromGaugeLeft = gauge.offsetLeft;
      const fromGaugeTop = gauge.offsetTop;

      gaugeStyle.display = "block";
      gaugeStyle.width = `${gaugeWidth}px`;
      gaugeStyle.height = `${gaugeHeight}px`;
      gaugeStyle.left = `${gaugeLeft}px`;
      gaugeStyle.top = `${gaugeTop}px`;

      if (
        !this.#speedometerVisible ||
        this.#initial ||
        caretMovementStyle !== CaretMovementStyle.Smooth
      ) {
        if (this.#speedometerAnimation != null) {
          this.#speedometerAnimation.cancel();
          this.#speedometerAnimation = null;
        }
      } else {
        if (this.#speedometerAnimation != null) {
          this.#speedometerAnimation.cancel();
          this.#speedometerAnimation = null;
        } else if (
          fromGaugeLeft !== gaugeLeft ||
          fromGaugeTop !== gaugeTop
        ) {
          this.#speedometerAnimation = gauge.animate(
            [
              {
                left: `${fromGaugeLeft}px`,
                top: `${fromGaugeTop}px`,
              },
              {
                left: `${gaugeLeft}px`,
                top: `${gaugeTop}px`,
              },
            ],
            {
              duration: wpmToDuration(120),
              iterations: 1,
              easing: "linear",
            },
          );
          const clear = () => {
            this.#speedometerAnimation = null;
          };
          this.#speedometerAnimation.onfinish = clear;
          this.#speedometerAnimation.oncancel = clear;
          this.#speedometerAnimation.onremove = clear;
        }
      }
      this.#speedometerVisible = true;
    } else {
      if (this.#speedometerAnimation != null) {
        this.#speedometerAnimation.cancel();
        this.#speedometerAnimation = null;
      }
      this.#speedometerVisible = false;
    }

    this.#initial = false;
  }

  #hide(cursor: HTMLElement) {
    const { style } = cursor;

    cursor.textContent = "";

    style.display = "none";
    style.left = "";
    style.top = "";
    style.width = "";
    style.height = "";

    const gauge = this.#speedometerRef.current;
    if (gauge != null) {
      const gaugeStyle = gauge.style;
      gaugeStyle.display = "none";
      gaugeStyle.left = "";
      gaugeStyle.top = "";
      gaugeStyle.width = "";
      gaugeStyle.height = "";
    }
    if (this.#speedometerAnimation != null) {
      this.#speedometerAnimation.cancel();
      this.#speedometerAnimation = null;
    }

    this.#initial = true;
    this.#speedometerVisible = false;
  }

  override render(): ReactNode {
    const { settings, speedometer, children } = this.props;
    const showSpeedometer =
      settings.speedometer && speedometer != null && speedometer.wpm != null;
    return (
      <div ref={this.#containerRef} style={containerStyle}>
        <span
          ref={this.#cursorRef}
          style={{
            ...cursorStyle,
            ...getCursorStyle(settings.caretShapeStyle),
          }}
        />
        {showSpeedometer && (
          <span ref={this.#speedometerRef} style={speedometerStyle}>
            <Speedometer
              wpm={speedometer.wpm!}
              targetWpm={speedometer.targetWpm}
            />
          </span>
        )}
        {children}
      </div>
    );
  }
}

const containerStyle = {
  display: "block",
  position: "relative",
} satisfies CSSProperties;

const cursorStyle = {
  display: "block",
  position: "absolute",
  left: 0,
  top: 0,
  width: 0,
  height: 0,
} satisfies CSSProperties;

const speedometerStyle = {
  display: "none",
  position: "absolute",
  left: 0,
  top: 0,
  width: 0,
  height: 0,
  pointerEvents: "none",
} satisfies CSSProperties;

function wpmToDuration(wpm: number): number {
  return Math.round(1000 / ((wpm * 5) / 60));
}

function offsetWithin(
  element: HTMLElement,
  container: HTMLElement,
  property: "offsetLeft" | "offsetTop",
): number {
  let sum = 0;
  let current: HTMLElement | null = element;
  while (current != null && current !== container) {
    sum += current[property];
    current = current.offsetParent as HTMLElement | null;
  }
  return sum;
}
