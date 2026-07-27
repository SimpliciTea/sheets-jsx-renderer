import type { Orientation } from "./layout";
import { getColWidth } from "./layout";
import type { RegionProps } from "./primitives";
import { assertUnreachable, getCoverSheet } from "./utils";

/**
 * TODO: Sources Section
 * - [x] direct render grid of 8 text
 * - [x] render a richtext segment in a string
 * - [x] render a small grid
 * - [ ] auto-wrap render pointer when out of room for fixed width element
 * - [ ] auto-wrap for fluid width element
 */

export type RenderedSize = {
  renderedColCount: number;
  renderedRowCount: number;
};

export type RenderFn = (parentContext: RenderContext) => RenderedSize;

export type ComponentFn<T> = (props: T) => RenderFn;

export type RenderContext = {
  range: Range;
  contentRange: Range;
  contentRangeColCount: number;
  contentRangeRowCount: number;
  contentRangePxWidth: number;
  renderPointer: Range;
  orientation: Orientation;
  slug?: string;
  gutter: number;

  // TODO: name here? something capturing "unflushed, should advance"?
  // TODO: how to handle when to increment cross-axis for given orientation?
  renderedRowCount: number;
  renderedColCount: number;
  pointerColOffset: number;
  pointerRowOffset: number;

  advanceRenderPointer: (childSize: RenderedSize) => void;
};

export const makeRenderContext = (
  props: RegionProps,
  parentContext?: RenderContext,
): RenderContext => {
  // TODO: some kind of context-like setup would be good for global state like currently rendering sheets
  const sheet = getCoverSheet();

  // TODO: revisit necessity of pieces of this adopted from old model, like dual range things
  const range = getRenderRegionRange(sheet, props, parentContext);
  const contentRange = getRenderRegionContentRange(sheet, range, props);
  const renderPointer = contentRange.getCell(1, 1);

  const cRangeStart = contentRange.getColumn();
  const contentRangeColCount = contentRange.getNumColumns();
  const contentRangeRowCount = contentRange.getNumRows();
  const contentRangePxWidth = Array(contentRangeColCount)
    .fill(null)
    .reduce((acc, _, i) => acc + getColWidth(cRangeStart + i), 0);

  const context: RenderContext = {
    range,
    contentRange,
    contentRangeColCount,
    contentRangeRowCount,
    renderPointer,
    contentRangePxWidth,
    slug: props.slug,
    gutter: props.gutter ?? 0,
    orientation: props.orientation ?? "col",
    renderedRowCount: 0,
    renderedColCount: 0,
    pointerColOffset: 0,
    pointerRowOffset: 0,
    advanceRenderPointer: (childSize: RenderedSize) =>
      advanceRenderPointer(context, childSize),
  };

  return context;
};

// TODO: revisit if/when wrapping supported
const advanceRenderPointer = (
  ctx: RenderContext,
  { renderedColCount, renderedRowCount }: RenderedSize,
) => {
  switch (ctx.orientation) {
    case "col": {
      const rowStep = renderedRowCount + ctx.gutter;

      ctx.renderPointer = ctx.renderPointer.offset(rowStep, 0);
      ctx.pointerRowOffset += rowStep;

      ctx.renderedRowCount += renderedRowCount;
      ctx.renderedColCount = Math.max(ctx.renderedColCount, renderedColCount);
      break;
    }
    case "row": {
      const colStep = renderedColCount + ctx.gutter;

      ctx.renderPointer = ctx.renderPointer.offset(0, colStep);
      ctx.pointerColOffset += renderedColCount + ctx.gutter;

      ctx.renderedColCount += renderedColCount;
      ctx.renderedRowCount = Math.max(ctx.renderedRowCount, renderedRowCount);
      break;
    }
    default:
      assertUnreachable(ctx.orientation);
  }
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

  const [availableColSpace, availableRowSpace] = parentContext
    ? [getAvailableColSpace(parentContext), getAvailableRowSpace(parentContext)]
    : [sheetMaxCols, sheetMaxRows];

  const resolvedColSpan = colSpan ?? availableColSpace;
  const resolvedRowSpan = rowSpan ?? availableRowSpace;

  if (resolvedColSpan > availableColSpace)
    throw new Error("No fitty parent width");

  if (resolvedRowSpan > availableRowSpace)
    throw new Error("No fitty parent height");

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
