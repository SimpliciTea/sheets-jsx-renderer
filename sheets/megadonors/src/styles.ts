import { assertUnreachable, typedKeys } from "./utils";

export type HAlign = "left" | "center" | "right" | "normal";
export type VAlign = "top" | "middle" | "bottom";
export type FontLine = "underline" | "line-through" | "none";

export type TextStyles = {
  fontSize?: number;
  fontFamily?: string; // TODO: restrict or strongly type? how to handle custom fonts?
  bold?: boolean;
  italic?: boolean;
  underline?: boolean;
  strikethrough?: boolean;
  color?: string;
};

export type RangeStyles = {
  hAlign?: HAlign;
  vAlign?: VAlign;
  wrap?: boolean;
  backgroundColor?: string;
};

export type Styles = TextStyles & RangeStyles;

const cachedTextStyles: Record<string, TextStyle> = {};

// TODO: do we suffer any meaningful perf issues by individual vs. chained calls for styling?
// TODO: should cached styles be whole applied style object sets where they are compared to context style
//       to avoid reapplication if nothing has changed? perhaps overkill? NOTE: TextStyle.copy() method for inheritance
export const applyStyles = (range: Range, styles: Styles = {}) => {
  // styles to apply via compiled TextStyle obj
  const textStyles = {
    fontFamily: styles.fontFamily,
    fontSize: styles.fontSize,
    color: styles.color, // TODO: color objects?
    italic: styles.italic,
    underline: styles.underline,
    strikethrough: styles.strikethrough,
    bold: styles.bold,
  } as const satisfies { [K in keyof TextStyles & {}]: TextStyles[K] };

  // styles to apply directly to range
  const rangeStyles = {
    hAlign: styles.hAlign,
    vAlign: styles.vAlign,
    wrap: styles.wrap,
    backgroundColor: styles.backgroundColor,
  } as const satisfies { [K in keyof RangeStyles & {}]: RangeStyles[K] };

  // apply direct range styles
  for (const key of typedKeys(rangeStyles)) {
    switch (key) {
      case "backgroundColor": {
        if (rangeStyles[key] !== undefined)
          range.setBackground(rangeStyles[key]);
        break;
      }
      case "hAlign": {
        if (rangeStyles[key] !== undefined)
          range.setHorizontalAlignment(rangeStyles[key]);
        break;
      }
      case "vAlign": {
        if (rangeStyles[key] !== undefined)
          range.setVerticalAlignment(rangeStyles[key]);
        break;
      }
      case "wrap": {
        if (rangeStyles[key] !== undefined) range.setWrap(rangeStyles[key]);
        break;
      }
      default:
        assertUnreachable(key);
    }
  }

  // if matching text style set hasn't been built, build one!
  const hash = JSON.stringify(textStyles);
  if (!(hash in cachedTextStyles)) {
    const builder = SpreadsheetApp.newTextStyle();

    for (const key of typedKeys(textStyles)) {
      switch (key) {
        case "fontSize": {
          if (textStyles[key] !== undefined)
            builder.setFontSize(textStyles[key]);
          break;
        }
        case "fontFamily": {
          if (textStyles[key] !== undefined)
            builder.setFontFamily(textStyles[key]);
          break;
        }
        case "color": {
          if (textStyles[key] !== undefined)
            builder.setForegroundColor(textStyles[key]);
          break;
        }
        case "bold": {
          if (textStyles[key] !== undefined) builder.setBold(textStyles[key]);
          break;
        }
        case "italic": {
          if (textStyles[key] !== undefined) builder.setItalic(textStyles[key]);
          break;
        }
        case "underline": {
          if (textStyles[key] !== undefined)
            builder.setUnderline(textStyles[key]);
          break;
        }
        case "strikethrough": {
          if (textStyles[key] !== undefined)
            builder.setStrikethrough(textStyles[key]);
          break;
        }
        default:
          assertUnreachable(key);
      }
    }

    cachedTextStyles[hash] = builder.build();
  }

  // finally, apply and return the compiled TextStyles
  const textStyle = cachedTextStyles[hash];
  range.setTextStyle(textStyle);

  return textStyle;
};
