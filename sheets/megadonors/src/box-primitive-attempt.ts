import pixelWidth from "string-pixel-width";
import type { FontLine, HAlign, Orientation, VAlign } from "./layout";
import { getColWidth, getLayoutRegionRange, getRowHeight } from "./layout";
import { debugLog } from "./logging";
import { getLayoutRegion } from "./sidebar-content";
import { theme } from "./theme";
import { assertUnreachable, getCoverSheet } from "./utils";

/**
 * TODOS:
 * - LogLevel named loggers
 * - work in themeing better, link styles basic rn
 * - flex/automated grid spacing?
 * - assess ordering of file functions, what should be factored into own files
 */

const _debugLogRenderContext = (context: RenderContext, message?: string) => {
  debugLog({
    ...context,
    range: context.range.getA1Notation(),
    contentRange: context.contentRange.getA1Notation(),
    renderPointer: context.renderPointer.getA1Notation(),
    message,
  });
};

const _debugLogRenderPointer = (context: RenderContext, message?: string) => {
  debugLog({
    message: message ?? `render-pointer: ${context.slug}`,
    renderPointer: context.renderPointer.getA1Notation(),
    pointerColOffset: context.pointerColOffset,
    pointerRowOffset: context.pointerRowOffset,
  });
};

const wipeRange = (range: Range) => {
  range.clearContent();
  range.breakApart();
};

export const renderSidebarContentBar = () => {
  const coverSheet = getCoverSheet();

  // TODO: can we/ought we incorporate this into Root?
  const layoutRegionRange = getLayoutRegionRange(coverSheet, "sidebar");
  wipeRange(layoutRegionRange);

  Root([
    Region({
      orientation: "row",
      children: [
        Region({
          colSpan: layoutRegionRange.getNumColumns(),
          padX: 1,
          padY: 1,
          gutter: 4,
          children: [
            SidebarSection({
              title: "Settings",
              children: [
                Region({
                  orientation: "row",
                  children: [
                    Text({ value: "Scale", styles: { fontWeight: "bold" } }),
                  ],
                }),
                Region({
                  orientation: "row",
                  children: [
                    Text({
                      value: "Dollar Mode",
                      styles: { fontWeight: "bold" },
                    }),
                  ],
                }),
              ],
            }),
            SidebarSection({
              title: "Legend",
              children: [
                LegendEntry({
                  label: "To Democrats",
                  color: theme.colors.parties.dem,
                }),
                LegendEntry({
                  label: "To Republicans",
                  color: theme.colors.parties.rep,
                }),
                LegendEntry({
                  label: "Non-Coded",
                  color: theme.colors.parties.nonCoded,
                }),
              ],
            }),
            SidebarSection({
              title: "Method Notes",
              gutter: 1,
              children: [
                Paragraph({
                  value:
                    "Scale: Shared uses the same axis range across cycles. Individual lets each cycle use its own range.",
                }),
                Paragraph({
                  value:
                    "Non-Coded = Total Contributions − To Democrats − To Republicans.",
                }),
                Paragraph({
                  value: "It does not mean politically neutral.",
                }),
              ],
            }),
            SidebarSection({
              title: "Sources",
              children: [
                Text({ value: "Contributions Data:" }),
                Region({
                  orientation: "row",
                  children: [
                    ...[2024, 2022, 2020, 2018].map((year) =>
                      Link({
                        label: year,
                        href: makeCycleUrl(year),
                        colCount: 4,
                        styles: { hAlign: "center" },
                      }),
                    ),
                  ],
                }),
                Region({
                  orientation: "row",
                  children: [
                    ...[2016, 2014, 2012, 2010].map((year) =>
                      Link({
                        label: year,
                        href: makeCycleUrl(year),
                        colCount: 4,
                        styles: { hAlign: "center" },
                      }),
                    ),
                  ],
                }),
              ],
            }),
          ],
        }),
      ],
    }),
  ]);
};

type RenderContext = {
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

const makeRenderContext = (
  props: RegionProps,
  parentContext?: RenderContext,
): RenderContext => {
  // TODO: some kind of context-like setup would be good for global state like currently rendering sheets
  const sheet = getCoverSheet();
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

type RenderedSize = {
  renderedColCount: number;
  renderedRowCount: number;
};

type RenderFn = (parentContext: RenderContext) => RenderedSize;

type ComponentFn<T> = (props: T) => RenderFn;

type RegionProps = {
  colSpan?: number;
  rowSpan?: number;
  orientation?: Orientation;
  gutter?: number;
  padX?: number;
  padY?: number;
  slug?: string;
  children?: RenderFn[];
};

const Region: ComponentFn<RegionProps> = (props) => {
  return (context) => {
    const state = makeRenderContext(props, context);
    // _debugLogRenderContext(state, `state-initial: ${props.slug}`);

    for (const child of props.children ?? []) {
      const renderedSize = child(state);
      state.advanceRenderPointer(renderedSize);
      _debugLogRenderPointer(state, `post-child: ${props.slug}`);
    }

    return {
      renderedRowCount: state.renderedRowCount,
      renderedColCount: state.renderedColCount,
    };
  };
};

const Root = (children: RenderFn[]) => {
  const rootContext = makeRenderContext({ slug: "root" });
  return Region({ slug: "root", children })(rootContext);
};

type SidebarSectionProps = {
  title: string;
  gutter?: number;
  slug?: string;
  children: RenderFn[];
};

const SidebarSection: ComponentFn<SidebarSectionProps> = (props) =>
  Region({
    slug: `sidebar-section-${props.slug ?? "anon"}`,
    children: [
      SectionHeader({ text: props.title }),
      Region({
        slug: `sidebar-section-${props.slug}__content`,
        gutter: props.gutter,
        children: props.children,
      }),
    ],
  });

type SectionHeaderProps = {
  text: string;
};

const SectionHeader: ComponentFn<SectionHeaderProps> = (props) =>
  Text({
    value: props.text,
    styles: { fontWeight: "bold", color: theme.colors.sidebarHeader },
  });

type LegendRowProps = {
  label: string;
  color: string;
};

const LegendEntry = ({ label, color }: LegendRowProps) =>
  Text({ value: `■ ${label}`, styles: { color } });

// estimate from UI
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

const getTextRenderRowCount = (context: RenderContext, text: string) => {
  const { textHeightPx } = estimateTextRenderHeight(context, text);

  const startRow = context.renderPointer.getRow();

  let pointerRow = startRow;
  let acc = getRowHeight(startRow);

  while (acc < textHeightPx) acc += getRowHeight(++pointerRow);

  return pointerRow - startRow + 1;
};

const getTextRenderColCount = (context: RenderContext, text: string) => {
  const { lineCount } = estimateTextRenderHeight(context, text);

  if (lineCount > 1) return context.contentRangeColCount;

  const textWidthPx = getTextWidth(context, text);
  const withInnatePadding = textWidthPx + 2 * INNATE_CELL_H_PAD_PX;

  const startCol = context.renderPointer.getColumn();
  let pointerCol = startCol;
  let acc = getColWidth(startCol);

  while (acc < withInnatePadding) acc += getColWidth(++pointerCol);

  return pointerCol - startCol + 1;
};

type TextStyles = {
  fontSize?: number;
  fontWeight?: FontWeight;
  fontLine?: FontLine;
  color?: string;
};

type CellStyles = {
  hAlign?: HAlign;
  vAlign?: VAlign;
  wrap?: boolean;
};

type RangeStyles = TextStyles & CellStyles;

const typedKeys = <T extends Record<string, unknown>>(obj: T) =>
  Object.keys(obj) as Array<keyof T>;

// TODO: do we suffer any meaningful perf issues by individual vs. chained calls for styling?
// TODO: does it matter if we're gonna end up using cached textStyle objects?
const setRangeStyles = (range: Range, styles: RangeStyles = {}) => {
  for (const key of typedKeys(styles)) {
    switch (key) {
      case "fontSize": {
        if (styles[key] !== undefined) range.setFontSize(styles[key]);
        break;
      }
      case "color": {
        if (styles[key] !== undefined) range.setFontColor(styles[key]);
        break;
      }
      case "fontWeight": {
        if (styles[key] !== undefined) range.setFontWeight(styles[key]);
        break;
      }
      case "hAlign": {
        if (styles[key] !== undefined)
          range.setHorizontalAlignment(styles[key]);
        break;
      }
      case "fontLine": {
        if (styles[key] !== undefined) range.setFontLine(styles[key]);
        break;
      }
      case "vAlign": {
        if (styles[key] !== undefined) range.setVerticalAlignment(styles[key]);
        break;
      }
      case "wrap": {
        if (styles[key] !== undefined) range.setWrap(styles[key]);
        break;
      }
      default:
        assertUnreachable(key);
    }
  }
};

// TODO: should value be just... bare child text? not sure if there is any sense trying to make bare text children work?
//       or should value be a prop?
type TextProps = {
  value: string;
  styles?: RangeStyles;
  colCount?: number;
};

// TODO: explore SpreadsheetApp text styles?
// TODO: use set options API?
const Text: ComponentFn<TextProps> = (props) => (context) => {
  setRangeStyles(context.renderPointer, props.styles);

  const colCount =
    props.colCount ?? getTextRenderColCount(context, props.value);
  const rowCount = getTextRenderRowCount(context, props.value);

  if (context.orientation === "row" && !props.styles?.wrap) {
    if (getAvailableColSpace(context) < colCount) {
      throw new Error("Non-Wrapping Text cannot fit in parent row");
    }
  }

  // TODO: potential perf test, merge before styling? if so, be sure row count is measured with resolved text size
  context.renderPointer
    .offset(0, 0, rowCount, colCount)
    .merge()
    .setValue(props.value);

  return { renderedRowCount: rowCount, renderedColCount: colCount };
};

type ParagraphProps = {
  value: string;
  styles?: Omit<RangeStyles, "wrap">;
  colCount?: number;
};

const Paragraph: ComponentFn<ParagraphProps> = (props) =>
  Text({ ...props, styles: { ...props.styles, wrap: true } });

type LinkProps = {
  label: string | number;
  href: string;
  styles?: RangeStyles;
  colCount?: number;
};

// TODO: work theming into new render component pattern
const Link: ComponentFn<LinkProps> = (props) => (context) => {
  setRangeStyles(context.renderPointer, {
    ...props.styles,
    fontSize: props.styles?.fontSize ?? 10,
    color: props.styles?.color ?? theme.colors.sidebarLink, // TODO - region/default/inheritance w/e
    wrap: props.styles?.wrap ?? true,
    fontLine: props.styles?.fontLine ?? "underline",
  });

  const parsedLabel = props.label.toString();

  const colCount =
    props.colCount ?? getTextRenderColCount(context, parsedLabel);
  const rowCount = getTextRenderRowCount(context, parsedLabel);

  if (context.orientation === "row" && !props.styles?.wrap) {
    if (getAvailableColSpace(context) < colCount) {
      throw new Error("Non-Wrapping Text cannot fit in parent row");
    }
  }

  const richText = SpreadsheetApp.newRichTextValue()
    .setText(parsedLabel)
    .setLinkUrl(props.href)
    .build();

  context.renderPointer
    .offset(0, 0, rowCount, colCount)
    .merge()
    .setRichTextValue(richText);

  return { renderedRowCount: rowCount, renderedColCount: colCount };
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

const makeCycleUrl = (year: number) =>
  `https://www.opensecrets.org/elections-overview/biggest-donors?cycle=${year}`;

/**
 * TODO: Sources Section
 * - [x] direct render grid of 8 text
 * - [x] render a richtext segment in a string
 * - [x] render a small grid
 * - [ ] auto-wrap render pointer when out of room for fixed width element
 * - [ ] auto-wrap for fluid width element
 */

const getAvailableColSpace = (context: RenderContext) =>
  context.contentRangeColCount - context.pointerColOffset;

const getAvailableRowSpace = (context: RenderContext) =>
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
