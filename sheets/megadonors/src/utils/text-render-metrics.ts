import pixelWidth from "string-pixel-width";
import { pxToColSpan, pxToRowSpan } from "@/layout";
import { RenderContext } from "@/render-context";

const INNATE_CELL_H_PAD_PX = 4;

const supportedFonts = [
  "andale mono",
  "arial",
  "avenir",
  "avenir next",
  "comic sans ms",
  "courier new",
  "georgia",
  "helvetica",
  "impact",
  "inter",
  "times new roman",
  "trebuchet ms",
  "verdana",
  "webdings",
  "open sans",
  "tahoma",
  "quantify",
] as const;

const resolveFontFamily = (context: RenderContext) => {
  const family = context.renderPointer.getFontFamily().toLowerCase();
  return supportedFonts.find((f) => f === family) ?? "arial";
};

const getFontSizePx = (context: RenderContext) => {
  const sizePt = context.renderPointer.getFontSize();
  const sizePx = sizePt * (96 / 72);

  return sizePx;
};

const getTextWidth = (context: RenderContext, text: string) => {
  // TODO: do we need to read off pointer, or can we pass from known values? can we decouple from context? should we?
  const size = getFontSizePx(context);
  const weight = context.renderPointer.getFontWeight();
  const style = context.renderPointer.getFontStyle();
  const font = resolveFontFamily(context);

  const textWidth = pixelWidth(text, {
    font,
    size,
    bold: weight === "bold",
    italic: style === "italic",
  });

  return textWidth;
};

// TODO: test dropping half of 5 px addition when vAlign is top or bottom?
const estimateTextRenderHeight = (context: RenderContext, text: string) => {
  // TODO: scope to near context, e.g. fixed cols, offset render in row, etc
  const boundingWidthPx = context.contentRangePxWidth;
  const fontSizePt = context.renderPointer.getFontSize();
  const textWidthPx = getTextWidth(context, text);

  const lineCount = Math.max(1, Math.ceil(textWidthPx / boundingWidthPx));

  const lineHeightPx = Math.round(fontSizePt * 1.6);

  return {
    lineCount,
    lineHeightPx,
    textHeightPx: lineCount * lineHeightPx + 5,
  };
};

export const getTextRenderRowCount = (context: RenderContext, text: string) => {
  const { textHeightPx } = estimateTextRenderHeight(context, text);
  return pxToRowSpan(textHeightPx, context.renderPointer.getRow());
};

export const getTextRenderColCount = (context: RenderContext, text: string) => {
  const { lineCount } = estimateTextRenderHeight(context, text);

  if (lineCount > 1) return context.contentRangeColCount;

  const textWidthPx = getTextWidth(context, text);
  const withInnatePadding = textWidthPx + 2 * INNATE_CELL_H_PAD_PX;

  return pxToColSpan(withInnatePadding, context.renderPointer.getColumn());
};
