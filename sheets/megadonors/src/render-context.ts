import { JsxNode } from "@/jsx-runtime";
import { RegionProps } from "./components/Region";
import { debugPaintRenderBoxes, getDebugRenderBoxColor } from "./debug-toggles";
import { getColWidth } from "./layout";
import { debugLog, debugLogRenderPointer } from "./logging";
import { assertUnreachable, getCoverSheet } from "./utils";

/**
 * TODO: Sources Section
 * - [x] direct render grid of 8 text
 * - [x] render a richtext segment in a string
 * - [x] render a small grid
 * - [ ] auto-wrap render pointer when out of room for fixed width element
 * - [ ] auto-wrap for fluid width element
 */

export type Orientation = "row" | "col";

export type RenderResult = {
  renderedColCount: number;
  renderedRowCount: number;
};

export type RenderFn = (parentContext: RenderContext) => RenderResult;

export type IntrinsicComponentFn<
  T extends { children?: ScalarValue } = object,
> = (props: T) => RenderFn;

export type ComponentFn<T extends { children?: JsxNode }> = (
  props: T,
) => RenderFn;

export type ScalarValue = string | number | null | boolean | Date | null;

// TODO: might be carrying too much semantically or literally after series of refactors
export type RenderContext = {
  slug: string;
  sheet: Sheet;
  range: Range;
  renderBoxDepth: number;
  contentRange: Range;
  contentRangeColCount: number;
  contentRangeRowCount: number;
  contentRangePxWidth: number;
  renderPointer: Range;
  orientation: Orientation;
  gutter: number;
  childCount: number;
  hasPadding: boolean;

  renderedRowCount: number;
  renderedColCount: number;
  pointerColOffset: number;
  pointerRowOffset: number;

  advanceRenderPointer: (
    renderResult: RenderResult,
    isLastChild: boolean,
    debug?: boolean,
  ) => void;
};

export const makeRenderContext = (
  props: RegionProps,
  parentContext?: RenderContext,
): RenderContext => {
  // TODO: some kind of context-like setup would be good for global state like currently rendering sheets
  const sheet = getCoverSheet();

  // TODO: revisit necessity of pieces of this adopted from old model, like dual range things
  //       NOTE: later thinking, definitely leaning towards nested contexts over one context
  //             with conditionally offset contentrange? feels semantically cleaner
  const range = getRenderRegionRange(sheet, props, parentContext);

  const hasPadding = !!props.padX || !!props.padY;
  const contentRange = hasPadding
    ? getRenderRegionContentRange(sheet, range, props)
    : range;

  const parentDepth = parentContext?.renderBoxDepth ?? 0;
  const renderBoxDepth = hasPadding ? parentDepth + 2 : parentDepth + 1;

  const renderPointer = contentRange.getCell(1, 1);

  const cRangeStart = contentRange.getColumn();
  const contentRangeColCount = contentRange.getNumColumns();
  const contentRangeRowCount = contentRange.getNumRows();
  const contentRangePxWidth = Array(contentRangeColCount)
    .fill(null)
    .reduce((acc, _, i) => acc + getColWidth(cRangeStart + i), 0);

  const context: RenderContext = {
    slug: props.slug ?? "*",
    renderBoxDepth,
    sheet,
    range,
    contentRange,
    contentRangeColCount,
    contentRangeRowCount,
    renderPointer,
    contentRangePxWidth,
    gutter: props.gutter ?? 0,
    orientation: props.orientation ?? "col",
    childCount: props.children?.length ?? 0,
    hasPadding,
    renderedRowCount: 0,
    renderedColCount: 0,
    pointerColOffset: 0,
    pointerRowOffset: 0,
    advanceRenderPointer: (
      renderResult: RenderResult,
      isLastChild: boolean,
      debug?: boolean,
    ) => advanceRenderPointer(context, renderResult, isLastChild, debug),
  };

  debugPaintRenderBox(context);

  return context;
};

const debugPaintRenderBox = (ctx: RenderContext) => {
  const { hasPadding, renderBoxDepth } = ctx;

  const rangeDepth = hasPadding ? renderBoxDepth - 1 : renderBoxDepth;
  const cRangeDepth = renderBoxDepth;

  const rangeColor = getDebugRenderBoxColor(rangeDepth);
  const cRangeColor = getDebugRenderBoxColor(cRangeDepth);

  ctx.range.setBackground(rangeColor);
  ctx.contentRange.setBackground(cRangeColor);
};

const debugPaintGutterBorder = (ctx: RenderContext, gutter: number) => {
  if (!gutter) return;

  const [colOffset, rowOffset] =
    ctx.orientation === "col" ? [0, -gutter] : [-gutter, 0];

  const [colCount, rowCount] =
    ctx.orientation === "col"
      ? [ctx.contentRangeColCount, gutter]
      : [gutter, ctx.renderedRowCount];

  const internalV = ctx.orientation === "row";
  const internalH = ctx.orientation === "col";

  ctx.renderPointer
    .offset(rowOffset, colOffset, rowCount, colCount)
    .setBorder(true, true, true, true, internalV, internalH);
};

// TODO: revisit if/when wrapping supported
// TODO: fix advancing gutter space for last child
const advanceRenderPointer = (
  ctx: RenderContext,
  { renderedColCount, renderedRowCount }: RenderResult,
  isLastChild: boolean,
  debug = false,
) => {
  switch (ctx.orientation) {
    case "col": {
      const gutter = isLastChild ? 0 : ctx.gutter;
      const rowStep = renderedRowCount + gutter;

      ctx.renderPointer = ctx.renderPointer.offset(rowStep, 0);

      ctx.pointerRowOffset += rowStep;
      ctx.renderedRowCount += rowStep;
      ctx.renderedColCount = Math.max(ctx.renderedColCount, renderedColCount);

      if (debugPaintRenderBoxes) debugPaintGutterBorder(ctx, gutter);

      if (debug) {
        const message = `[ADVANCE_PTR] ${ctx.slug ?? "*"}`;
        debugLog({ message, isLastChild, gutter, rowStep });
      }
      break;
    }
    case "row": {
      const gutter = isLastChild ? 0 : ctx.gutter;
      const colStep = renderedColCount + gutter;

      ctx.renderPointer = ctx.renderPointer.offset(0, colStep);

      ctx.pointerColOffset += colStep;
      ctx.renderedColCount += colStep;
      ctx.renderedRowCount = Math.max(ctx.renderedRowCount, renderedRowCount);

      if (debugPaintRenderBoxes) debugPaintGutterBorder(ctx, gutter);

      if (debug) {
        const message = `[ADVANCE_PTR] ${ctx.slug ?? "*"}`;
        debugLog({ message, isLastChild, gutter, colStep });
      }
      break;
    }
    default:
      assertUnreachable(ctx.orientation);
  }

  if (debug) debugLogRenderPointer(ctx);
};

export const getAvailableColSpace = (context: RenderContext) =>
  context.contentRangeColCount - context.pointerColOffset;

export const getAvailableRowSpace = (context: RenderContext) =>
  context.contentRangeRowCount - context.pointerRowOffset;

// TODO: probably just split these instead of the series of ternaries?
//       or maybe something like... if not parent, create parent from sheet root space?
export const getRenderRegionRange = (
  sheet: Sheet,
  props: RegionProps,
  parentContext?: RenderContext,
) => {
  const { colSpan, rowSpan } = props;

  const sheetMaxCols = sheet.getMaxColumns();
  const sheetMaxRows = sheet.getMaxRows();

  const [colStart, rowStart] = parentContext
    ? [
        parentContext.renderPointer.getColumn(),
        parentContext.renderPointer.getRow(),
      ]
    : [1, 1];

  // TODO: why is this saying only 24 / 28 cols are available? padding issue?
  const [availableColSpace, availableRowSpace] = parentContext
    ? [getAvailableColSpace(parentContext), getAvailableRowSpace(parentContext)]
    : [sheetMaxCols, sheetMaxRows];

  const resolvedColSpan = colSpan ?? availableColSpace;
  const resolvedRowSpan = rowSpan ?? availableRowSpace;

  if (resolvedColSpan > availableColSpace) {
    const message = `[REGION] ${props.slug ?? "*"}: No fitty parent width`;
    const { children, ...propsRest } = props;
    debugLog({ propsRest, message, availableColSpace, resolvedColSpan });
    throw new Error(message);
  }

  if (resolvedRowSpan > availableRowSpace) {
    const message = `[REGION] ${props.slug ?? "*"}: No fitty parent height`;
    const { children, ...propsRest } = props;
    debugLog({ propsRest, message, availableRowSpace, resolvedRowSpan });
    throw new Error(message);
  }

  return sheet.getRange(rowStart, colStart, resolvedRowSpan, resolvedColSpan);
};

export const getRenderRegionContentRange = (
  sheet: Sheet,
  boundingRange: Range,
  props: RegionProps,
) => {
  const { padX, padY } = props;

  if (!padX && !padY) return boundingRange;

  const pColSpan = boundingRange.getNumColumns();
  const pRowSpan = boundingRange.getNumRows();

  const pColStart = boundingRange.getColumn();
  const pRowStart = boundingRange.getRow();

  const pColEnd = pColStart + pColSpan - 1;
  const pRowEnd = pRowStart + pRowSpan - 1;

  const [colStart, colEnd] = padX
    ? [pColStart + padX, pColEnd - padX]
    : [pColStart, pColEnd];

  const [rowStart, rowEnd] = padY
    ? [pRowStart + padY, pRowEnd - padY]
    : [pRowStart, pRowEnd];

  const resolvedColSpan = colEnd - colStart + 1;
  const resolvedRowSpan = rowEnd - rowStart + 1;

  return sheet.getRange(rowStart, colStart, resolvedRowSpan, resolvedColSpan);
};
