import pixelWidth from "string-pixel-width";
import { pxToColSpan, pxToRowSpan } from "@/layout-config";
import { debugLog } from "@/logging";
import { RenderContext } from "@/render-context";
import { applyStyles, Styles } from "@/styles";
import { getScratchSheet } from "@/utils";

const INNATE_CELL_PAD_X_PX = 3;
const INNATE_CELL_PAD_Y_PX = 2.5;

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

const resolveFontFamily = (ctx: RenderContext, styles?: Styles) => {
  const family = styles?.fontFamily ?? ctx.renderPointer.getFontFamily();
  const normalized = family.toLowerCase();

  return supportedFonts.find((f) => f === normalized) ?? "arial";
};

const resolveFontSizePx = (ctx: RenderContext, styles?: Styles) => {
  const sizePt = styles?.fontSize ?? ctx.renderPointer.getFontSize();
  return sizePt * (96 / 72);
};

// TODO: thinking this might best live in the actual cell component in the event that
// there are potential intermediaries? this styles-then-applied fallback assumes no
// additional styles applied on the way down the component tree
export const resolvePixelWidthLibParams = (
  ctx: RenderContext,
  styles?: Styles,
): Required<pixelWidth.Settings> => ({
  font: resolveFontFamily(ctx, styles),
  size: resolveFontSizePx(ctx, styles),
  bold: styles?.bold ?? ctx.renderPointer.getFontWeight() === "bold",
  italic: styles?.italic ?? ctx.renderPointer.getFontStyle() === "italic",
});

const innatePadXPx = 2 * INNATE_CELL_PAD_X_PX;
const innatePadYPx = 2 * INNATE_CELL_PAD_Y_PX;

const estimateTextRenderWidth = (
  ctx: RenderContext,
  text: string,
  styles?: Styles,
) => {
  const resolvedParams = resolvePixelWidthLibParams(ctx, styles);
  return pixelWidth(text, resolvedParams) + 2 * INNATE_CELL_PAD_X_PX;
};

// TODO: test dropping half of 5 px addition when vAlign is top or bottom?
const estimateTextRenderHeight = (
  ctx: RenderContext,
  text: string,
  styles?: Styles,
) => {
  // TODO: scope to near context, e.g. fixed cols, offset render in row, etc
  const boundingWidthPx = ctx.contentRangePxWidth - innatePadXPx;
  const resolvedStyles = resolvePixelWidthLibParams(ctx, styles); // TODO: bug, pxWidth style keys - centralize

  const lineHeightPx = Math.round(resolvedStyles.size * 1.2);
  const textWidthPx = pixelWidth(text, resolvedStyles);

  const lineCount = Math.max(1, Math.ceil(textWidthPx / boundingWidthPx));

  return {
    lineCount,
    lineHeightPx,
    textHeightPx: lineCount * lineHeightPx + innatePadYPx,
  };
};

export const getTextRenderRowCount = (
  ctx: RenderContext,
  text: string,
  styles?: Styles,
) => {
  const { textHeightPx } = estimateTextRenderHeight(ctx, text, styles);
  return pxToRowSpan(textHeightPx, ctx);
};

/** TODO: this should be refactored to use direct constraints on render cell request like
 *        bounding - should be the most accurate render space calc.
 *
 *        quick fix atm for replacing `string-pixel-width` library's glyph-based approximation
 *
 *        also... as currently written, this is good, but very slow - perhaps opt-in on a
 *        per-component basis?
 */
const measureTextWidthScratchSheet = (
  ctx: RenderContext,
  text: string,
  styles: Styles = {},
) => {
  const scratchSheet = getScratchSheet();
  const sourceRangeStyle = ctx.renderPointer.getTextStyle();

  const testRange = scratchSheet
    .getRange(1, 1)
    .setTextStyle(sourceRangeStyle)
    .setValue(text);
  applyStyles(testRange, styles);

  return scratchSheet.autoResizeColumn(1).getColumnWidth(1);
};

export const getTextRenderColCount = (
  ctx: RenderContext,
  text: string,
  styles?: Styles,
  precise: boolean = false,
  debug: boolean = false,
) => {
  const { lineCount } = estimateTextRenderHeight(ctx, text, styles);

  if (lineCount > 1) return ctx.contentRangeColCount;

  const widthPx = precise
    ? measureTextWidthScratchSheet(ctx, text, styles)
    : estimateTextRenderWidth(ctx, text, styles);

  if (debug) {
    debugLog({
      text,
      styles,
      widthPx,
    });
  }

  return pxToColSpan(widthPx, ctx);
};
