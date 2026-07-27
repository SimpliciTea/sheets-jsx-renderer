import pixelWidth from "string-pixel-width";
import type { FontLine, HAlign, Orientation, VAlign } from "./layout";
import { getColWidth, getRowHeight } from "./layout";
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

const _debugLogRegionContext = (context: RegionContext) => {
  debugLog({
    ...context,
    range: context.range.getA1Notation(),
    contentRange: context.contentRange.getA1Notation(),
    renderPointer: context.renderPointer.getA1Notation(),
  });
};

const wipeRange = (range: Range) => {
  range.clearContent();
  range.breakApart();
};

export const renderSidebarContentFoo = () => {
  const coverSheet = getCoverSheet();

  const layoutRegion = getLayoutRegion(coverSheet, "sidebar");
  wipeRange(layoutRegion.range);

  renderRoot([
    Region({
      orientation: "row",
      slug: "dashboard",
      children: [
        Region({
          slug: "sidebar",
          colSpan: layoutRegion.range.getNumColumns(),
          padX: 1,
          padY: 1,
          gutterN: 2,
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
              gutterN: 1,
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

type RegionContext = {
  range: Range;
  contentRange: Range;
  contentRangeColCount: number;
  contentRangeRowCount: number;
  contentRangePxWidth: number;
  renderPointer: Range;
  orientation: Orientation;
  slug?: string;
  gutterN: number;

  // TODO: name here? something capturing "unflushed, should advance"?
  // TODO: how to handle when to increment cross-axis for given orientation?
  renderedColCount: number;
  renderedRowCount: number;
  pointerColOffset: number;
  pointerRowOffset: number;

  advanceRenderPointer: () => void;
};

const makeRegionContext = (
  props: RegionProps,
  parentContext?: RegionContext,
): RegionContext => {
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

  const context: RegionContext = {
    range,
    contentRange,
    contentRangeColCount,
    contentRangeRowCount,
    renderPointer,
    contentRangePxWidth,
    slug: props.slug,
    gutterN: props.gutterN ?? 0,
    orientation: props.orientation ?? "col",
    renderedColCount: 0,
    renderedRowCount: 0,
    pointerColOffset: 0,
    pointerRowOffset: 0,
    advanceRenderPointer: () => advanceRenderPointer(context),
  };

  return context;
};

type RenderFn = (parentContext: RegionContext) => void;

// TODO: better approach for region root that doesn't get trapped with recurive parent dep?

type ComponentFn<T> = (props: T) => RenderFn;

type RegionProps = {
  colSpan?: number;
  rowSpan?: number;
  orientation?: Orientation;
  gutterN?: number;
  padX?: number;
  padY?: number;
  slug?: string;
  children?: RenderFn[];
};

const Region: ComponentFn<RegionProps> = (props) => {
  // debugLog({ buildingRegion: props.slug ?? "anonymous" });
  return (parentContext) => {
    // debugLog({ renderingRegion: props.slug ?? "anonymous" });
    const ownContext = makeRegionContext(props, parentContext);

    if (parentContext.slug?.includes("Settings")) {
      debugLog({ is: "ownContext" });
      _debugLogRegionContext(ownContext);
      debugLog({ is: "parentContext" });
      _debugLogRegionContext(parentContext);
    }

    for (const child of props.children ?? []) {
      child(ownContext);
      ownContext.advanceRenderPointer();
    }

    // advance parent's render pointer

    if (parentContext.slug?.includes("Settings")) {
      debugLog({ is: "ownContext" });
      _debugLogRegionContext(ownContext);
      debugLog({ is: "parentContext" });
      _debugLogRegionContext(parentContext);
    }
    // TODO WITH WRAPPING?
    const [colCount, rowCount] =
      ownContext.orientation === "row"
        ? [ownContext.pointerColOffset, ownContext.renderedRowCount]
        : [ownContext.renderedColCount, ownContext.pointerRowOffset];

    reportRenderSpace({
      context: parentContext,
      rowCount,
      colCount,
    });
  };
};

const renderRoot = (children: RenderFn[]) => {
  const rootContext = makeRegionContext({ slug: "root" });

  // _debugLogRegionContext(rootContext);

  return Region({ slug: "root", children })(rootContext);
};

type SidebarSectionProps = {
  title: string;
  gutterN?: number;
  children: RenderFn[];
};

const SidebarSection: ComponentFn<SidebarSectionProps> = (props) =>
  Region({
    slug: `sidebar-section-${props.title}`,
    children: [
      SectionHeader({ text: props.title }),
      Region({
        slug: `sidebar-section-${props.title}__content`,
        gutterN: props.gutterN,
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

/**
 * Twerkin on:
 *
 * Now tha tI'm trying to render box items in a row, I need to decide - does the
 * item need to be able to measure it's own layout reqs?
 *
 * Should that be something that is wrapped into a Component() type wrapper fn?
 *
 * for now, let's check:
 * - What level does the measurement need to happen at w.r.t. parent, siblings, etc?
 * - First let's get one row that we know fits to render with fixed colSpans
 * - then let's get a row that needs to wrap to fit to render
 */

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

const resolveFontFamily = (context: RegionContext) => {
  const family = context.renderPointer.getFontFamily().toLowerCase();
  return supportedFonts.find((f) => f === family) ?? "arial";
};

const getFontSizePx = (context: RegionContext) => {
  const sizePt = context.renderPointer.getFontSize();
  const sizePx = sizePt * (96 / 72);

  return sizePx;
};

const getTextWidth = (context: RegionContext, text: string) => {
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

const estimateTextRenderHeight = (context: RegionContext, text: string) => {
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

const getTextRenderRowCount = (context: RegionContext, text: string) => {
  const { textHeightPx } = estimateTextRenderHeight(context, text);

  const startRow = context.renderPointer.getRow();

  let pointerRow = startRow;
  let acc = getRowHeight(startRow);

  while (acc < textHeightPx) acc += getRowHeight(++pointerRow);

  return pointerRow - startRow + 1;
};

const getTextRenderColCount = (context: RegionContext, text: string) => {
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

  debugLog({
    text: props.value,
    colCount,
    rowCount,
  });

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

  // record used space and advance render pointer
  reportRenderSpace({ context, rowCount, colCount });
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

/**
 * SCRATCH: Text Row Layout
 * - default full-width may be undesirable, should depend on container orientation? treat all text as block?
 */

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

  // record used space and advance render pointer
  reportRenderSpace({ context, rowCount, colCount });

  return { renderedRowCount: rowCount, renderedColCount: colCount };
};

type RecordRenderSpaceParams = {
  context: RegionContext;
  rowCount: number;
  colCount: number;
};

const reportRenderSpace = ({
  context,
  rowCount,
  colCount,
}: RecordRenderSpaceParams) => {
  switch (context.orientation) {
    case "row": {
      context.renderedColCount = colCount;
      context.renderedRowCount = Math.max(context.renderedRowCount, rowCount);
      break;
    }
    case "col": {
      context.renderedColCount = Math.max(context.renderedColCount, colCount);
      context.renderedRowCount = rowCount;
      break;
    }
    default:
      return assertUnreachable(context.orientation);
  }
};

/**
 * Concept:
 *
 * renderRegion(props, ({ props, children }) => {
 *   for (const )
 * })
 */

const advanceRenderPointer = (context: RegionContext) => {
  let rowOffset: number;
  let colOffset: number;
  const gutterN = context.gutterN ?? 0;

  // debugLog({
  //   slug: context.props.slug,
  //   gutter: gutterN,
  // });

  // p sure only columns need carriage return as currently implemented?
  switch (context.orientation) {
    case "col": {
      [rowOffset, colOffset] = [
        context.renderedRowCount + gutterN,
        -context.pointerColOffset,
      ];

      context.renderedRowCount = 0;
      context.renderedColCount = 0;
      context.pointerColOffset = 0;
      context.pointerRowOffset += rowOffset;
      break;
    }
    case "row": {
      [rowOffset, colOffset] = [0, context.renderedColCount + gutterN];
      context.renderedColCount = 0;
      context.pointerColOffset += colOffset;
      break;
    }
    default:
      return assertUnreachable(context.orientation);
  }

  context.renderPointer = context.renderPointer.offset(rowOffset, colOffset);
};

const makeCycleUrl = (year: number) =>
  `https://www.opensecrets.org/elections-overview/biggest-donors?cycle=${year}`;

/**
 * rows:
 * - [block][block][block]
 * - advance Y to tallest block end + 1 + gutterN
 * - reset X to region region colStart
 */

/**
 * TODO: Sources Section
 * - [ ] direct render grid of 8 text
 * - [ ] render a richtext segment in a string
 * - [ ] render a small grid
 * - [ ] auto-wrap render pointer when out of room for fixed width element
 * - [ ] auto-wrap for fluid width element
 */

const getAvailableColSpace = (context: RegionContext) =>
  context.contentRangeColCount - context.pointerColOffset;

const getAvailableRowSpace = (context: RegionContext) =>
  context.contentRangeRowCount - context.pointerRowOffset;

// TODO: probably just split these instead of the series of ternaries?
//       or maybe something like... if not parent, create parent from sheet root space?
export const getRenderRegionRange = (
  sheet: Sheet,
  props: RegionProps,
  parentContext?: RegionContext,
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
