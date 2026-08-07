import {
  debugLogRenderTree,
  debugPaintGutterBox,
  debugPaintRenderBox,
} from "./debug-toggles";
import { KnownError } from "./errors";
import { getColWidth } from "./layout-config";
import { debugLog, debugLogRenderPointer } from "./logging";
import { assertUnreachable, getCoverSheet } from "./utils";

/**
 * TODO: Sources Section
 * - [ ] auto-wrap render pointer when out of room for fixed width element
 * - [ ] auto-wrap for fluid width element
 */

export type Orientation = "row" | "col";

export type RenderNode = RenderFn | null | undefined;

export type RenderChildren = RenderNode | RenderChildren[];

export type ScalarValue = string | number | boolean | Date;

export type JsxNode = RenderChildren | ScalarValue | JsxNode[];

export type RenderResult = {
  rowCount: number;
  colCount: number;
};

export type RenderFn = (parentContext: RenderContext) => RenderResult;

export type HasValidScalarChildren<T extends object = object> =
  "children" extends keyof T
    ? T["children"] extends ScalarValue | RichTextValue | null | undefined
      ? true
      : false
    : true;

export type IntrinsicComponentFn<T extends object = object> =
  HasValidScalarChildren<T> extends true
    ? (props: T, context: RenderContext) => RenderResult
    : never;

export type HasValidJsxChilren<T extends object = object> =
  "children" extends keyof T
    ? T["children"] extends RenderChildren | ScalarValue
      ? true
      : false
    : true;

export type ComponentFn<T extends object = Record<string, never>> =
  HasValidJsxChilren<T> extends true
    ? (props: T, context: RenderContext) => RenderNode
    : never;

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
  debug?: boolean;
  stackN: number;

  orientation: Orientation;
  gutter: number;

  padX: number;
  padY: number;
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

export type RenderContextProps = {
  children: RenderChildren;
  colSpan?: number;
  rowSpan?: number;
  orientation?: Orientation;
  gutter?: number;
  padX?: number;
  padY?: number;
  slug?: string;
  debug?: boolean;
};

let anonContextId = 0;
const getAnonContextId = () => ++anonContextId;

const makeRenderContext = (
  props: RenderContextProps,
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
    slug: props.slug ?? `*-${getAnonContextId()}`,
    debug: props.debug,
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
    padX: props.padX ?? 0,
    padY: props.padY ?? 0,
    stackN: 0,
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

  // TODO: handle painting renderBox without duplicate Range on renderContext
  debugPaintRenderBox(context);

  return context;
};

/**
 * TODO:
 * - is this ultimately coming back around to just like, a RenderBox component or primitive?
 **/
export const withNewRenderContext =
  (props: RenderContextProps): RenderFn =>
  (parentContext: RenderContext) => {
    if (!props.children)
      throw new KnownError(
        "Cannot construct a new render context for a null or undefined node",
      );

    const newContext = makeRenderContext(props, parentContext);
    return renderNode(props.children, newContext);
  };

type FlattenedChildren = Exclude<JsxNode, JsxNode[]>[];
const flattenChildren = (node: JsxNode): FlattenedChildren & {} => {
  if (node === null) return [];

  if (Array.isArray(node)) {
    return node.flatMap(flattenChildren);
  }

  return [node];
};

// TODO: how does padding fit into the redux model?
//       - dont like how gutter is an imperative step here

/** reduce child renders, stitched with gutter space, with container padding added */
const reduceRenderResults = (
  ctx: RenderContext,
  childResults: RenderResult[],
): RenderResult =>
  childResults.reduce((acc, curr, i) => {
    const gutter = i < childResults.length - 1 ? ctx.gutter : 0;

    switch (ctx.orientation) {
      case "row": {
        return {
          rowCount: acc.rowCount + curr.rowCount + gutter,
          colCount: Math.max(acc.colCount, curr.colCount),
        };
      }
      case "col": {
        return {
          rowCount: Math.max(acc.rowCount, curr.rowCount),
          colCount: acc.colCount + curr.colCount + gutter,
        };
      }
      default:
        return assertUnreachable(ctx.orientation);
    }
  });

const padRenderResult = (
  ctx: RenderContext,
  result: RenderResult,
): RenderResult => ({
  rowCount: result.rowCount + 2 * ctx.padY,
  colCount: result.colCount + 2 * ctx.padX,
});

export const renderNode = (node: JsxNode, ctx: RenderContext): RenderResult => {
  // scalar nodes fall through; initial 0-result maintains contract
  // TODO: store on renderContext itself? might be cleaner
  const renderResults: RenderResult[] = [{ rowCount: 0, colCount: 0 }];

  ctx.stackN++;

  if (Array.isArray(node)) {
    const children = flattenChildren(node);
    const childCount = children.length;

    // TODO: maybe just the... like ctx.render itself can handle this stuff?
    // how much is unnecessary ceremony at this point?
    for (const [i, child] of children.entries()) {
      if (typeof child === "function") {
        const childRenderResult = child(ctx);

        const isLastChild = i === childCount - 1;
        ctx.advanceRenderPointer(childRenderResult, isLastChild, ctx.debug);

        renderResults.push(childRenderResult);
      }
    }
  }

  if (typeof node === "function") {
    renderResults.push(node(ctx));
  }

  ctx.stackN--;

  const reduced = reduceRenderResults(ctx, renderResults);

  return ctx.stackN === 0 ? padRenderResult(ctx, reduced) : reduced;
};

// TODO: ...yeah... thinking... why not just, context.render()? if it's already getting it's children?
export const renderRoot = (children: RenderChildren): RenderResult => {
  const newContext = makeRenderContext({ children });
  return renderNode(children, newContext);
};

// TODO: revisit if/when wrapping supported
// TODO: fix advancing gutter space for last child
const advanceRenderPointer = (
  ctx: RenderContext,
  { rowCount: renderedColCount, colCount: renderedRowCount }: RenderResult,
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

      debugPaintGutterBox(ctx, gutter);
      debugLogRenderTree(ctx, gutter, rowStep);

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

      debugPaintGutterBox(ctx, gutter);
      debugLogRenderTree(ctx, gutter, colStep);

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
  props: RenderContextProps,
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
    // throw new Error(message);
  }

  if (resolvedRowSpan > availableRowSpace) {
    const message = `[REGION] ${props.slug ?? "*"}: No fitty parent height`;
    const { children, ...propsRest } = props;
    debugLog({ propsRest, message, availableRowSpace, resolvedRowSpan });
    // throw new Error(message);
  }

  return sheet.getRange(rowStart, colStart, resolvedRowSpan, resolvedColSpan);
};

export const getRenderRegionContentRange = (
  sheet: Sheet,
  boundingRange: Range,
  props: RenderContextProps,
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
