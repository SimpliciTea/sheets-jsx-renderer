import pixelWidth from "string-pixel-width";
import type { LayoutRegionDef, Orientation } from "./layout";
import { regionConfig } from "./layout";
import { theme } from "./theme";
import { assertUnreachable, getCoverSheet } from "./utils";

type LayoutRegion = {
  def: LayoutRegionDef;
  range: Range;
  contentRange: Range;
  slug: LayoutRegionSlug;
  renderPointer: Range;
  contentRangePxWidth: number;
  orientation: Orientation;

  // TODO: name here? something capturing "unflushed, should advance"?
  // TODO: how to handle when to increment cross-axis for given orientation?
  renderedColCount: number;
  renderedRowCount: number;
  pointerColOffset: number;

  advanceRenderPointer: (gutterN?: number) => void;
};

const layoutRegionCache: Record<string, LayoutRegion> = {};

type LayoutRegionSlug = keyof typeof regionConfig;

const _debugLogRegion = (region: LayoutRegion) => {
  console.log({
    ...region,
    range: region.range.getA1Notation(),
    contentRange: region.range.getA1Notation(),
    renderPointer: region.renderPointer.getA1Notation(),
  });
};

const wipeRange = (range: Range) => {
  range.clearContent();
  range.breakApart();
};

export const renderSidebarContent = () => {
  const coverSheet = getCoverSheet();
  const region = getLayoutRegion(coverSheet, "sidebar");

  renderRegion(region);
};

const makeRenderRegionState = (parentPointer: Range, props: RegionProps) => {
  // TODO: some kind of context-like setup would be good for global state like currently rendering sheets
  const sheet = getCoverSheet();
  const range = getRenderRegionRange(sheet, def);
  const contentRange = getRenderRegionContentRange(sheet, def);
  const renderPointer = contentRange.getCell(1, 1);

  const cRangeStart = contentRange.getColumn();
  const contentRangePxWidth = Array(contentRange.getNumColumns())
    .fill(null)
    .reduce((acc, _, i) => {
      return acc + sheet.getColumnWidth(cRangeStart + i);
    });

  const layoutRegion: LayoutRegion = {
    slug,
    def,
    range,
    contentRange,
    renderPointer,
    contentRangePxWidth,
    orientation: def.orientation ?? "col",
    renderedColCount: 0,
    renderedRowCount: 0,
    pointerColOffset: 0,
    advanceRenderPointer: (gutterN = 0) =>
      advanceRenderPointer(layoutRegion, gutterN),
  };

  layoutRegionCache[slug] = layoutRegion;
};

type RegionProps = {
  parentRenderPointer: Range;
  colSpan: number;
  rowSpan: number;
};

export const renderRegion = (props: RegionProps) => {
  wipeRange(props.range);

  const renderSectionHeader = (text: string) =>
    renderText(props, text, {
      weight: "bold",
      color: theme.colors.sidebarHeader,
    });

  renderSectionHeader("Legend");

  renderText(props, "■ To Democrats", {
    color: theme.colors.parties.dem,
  });

  renderText(props, "■ To Republicans", {
    color: theme.colors.parties.rep,
  });

  renderText(props, "■ Non-Coded", {
    color: theme.colors.parties.nonCoded,
  });

  props.advanceRenderPointer(2);

  renderSectionHeader("Method Notes");

  renderText(
    props,
    "Scale: Shared uses the same axis range across cycles. Individual lets each cycle use its own range.",
  );

  props.advanceRenderPointer(1);

  renderText(
    props,
    "Non-Coded = Total Contributions − To Democrats − To Republicans.",
  );

  renderText(props, "It does not mean politically neutral.");

  props.advanceRenderPointer(2);

  renderSectionHeader("Sources");

  renderText(props, "Contributions Data:", {
    weight: "bold",
  });

  // grid imperative first
  props.orientation = "row";
  for (const year of [2024, 2022, 2020, 2018]) {
    renderLink({
      region: props,
      text: year.toString(),
      href: makeCycleUrl(year),
      opts: { hAlign: "center", colCount: 4 },
    });
  }
  props.orientation = "col";
  props.advanceRenderPointer();

  props.orientation = "row";
  for (const year of [2024, 2022, 2020, 2018]) {
    renderLink({
      region: props,
      text: year.toString(),
      href: makeCycleUrl(year),
      opts: { hAlign: "center", colCount: 4 },
    });
  }
  props.orientation = "col";
  props.advanceRenderPointer();
};

const fudgeFactor = 1.1;
const lineHeightRatioAssumption = 1.6;

const estimateTextRenderHeight = (
  containerWidthPx: number,
  text: string,
  size = 10,
) => {
  const textWidth = pixelWidth(text, { font: "arial", size });
  const lineCount = Math.ceil((textWidth * fudgeFactor) / containerWidthPx);
  return lineCount * size * lineHeightRatioAssumption;
};

const getTextRenderRowCount = (
  renderPointer: Range,
  containerWidthPx: number,
  text: string,
) => {
  const fontSize = renderPointer.getFontSize();
  const textHeightPx = estimateTextRenderHeight(
    containerWidthPx,
    text,
    fontSize,
  );
  const sheet = renderPointer.getSheet();

  const startRow = renderPointer.getRow();
  let pointer = startRow;
  let acc = sheet.getRowHeight(startRow);

  while (acc < textHeightPx) {
    pointer++;
    acc += sheet.getRowHeight(pointer);
  }

  return pointer - startRow + 1;
};

type HAlign = "left" | "center" | "right" | "normal";
type VAlign = "top" | "middle" | "bottom";

type TextStyles = {
  fontSize?: number;
  fontColor?: string;
  fontWeight?: FontWeight;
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
      case "fontColor": {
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

type RenderRegion = {
  renderPointer: Range;
  advanceRenderPointer: (gutterN?: number) => void;
  colStart: number;
  rowStart: number;
  colCount: number;
  contentRangePxWidth: number;
  orientation: Orientation;
  renderedRowCount: number;
  renderedColCount: number;
};

type TextProps = {
  styles?: RangeStyles;
  colCount?: number;
};

// TODO: explore SpreadsheetApp text styles?
// TODO: use set options API?
const renderText = (
  region: RenderRegion,
  text: string,
  props: TextProps = {},
) => {
  setRangeStyles(region.renderPointer, props.styles);

  /**
   * TODO: flex if space available and no colCount passed? or just static width?
   *       Don't think this reconciles well with mix of grid and full-width at present
   */
  const colCount = props.colCount ?? region.colCount;
  const rowCount = getTextRenderRowCount(
    region.renderPointer,
    region.contentRangePxWidth,
    text,
  );

  // TODO: potential perf test, merge before styling? if so, be sure row count is measured with resolved text size
  region.renderPointer.offset(0, 0, rowCount, colCount).merge().setValue(text);

  // record used space and advance render pointer
  recordRenderSpace({ region, rowCount, colCount });
  region.advanceRenderPointer();

  return { renderedRowCount: rowCount, renderedColCount: colCount };
};

type LinkProps = {
  region: LayoutRegion;
  text: string;
  href: string;
  opts?: TextProps;
};

const renderLink = ({ region, text, href, opts }: LinkProps) => {
  // collect config w. fallback defaults
  const colCount = opts?.colCount ?? region.contentRange.getWidth();
  const size = opts?.size ?? region.def.defaultFontSize ?? 10;
  const color = opts?.color ?? region.def.defaultLinkColor ?? null;
  const weight = opts?.weight ?? "normal";
  const hAlign = opts?.hAlign ?? "normal";

  // use set options API?
  const rowCount = getTextRenderRowCount(
    region.renderPointer,
    region.contentRangePxWidth,
    text,
    size,
  );

  const richText = SpreadsheetApp.newRichTextValue()
    .setText(text)
    .setLinkUrl(href)
    .build();

  // render the stuff
  region.renderPointer
    .offset(0, 0, rowCount, colCount)
    .merge()
    .setFontWeight(weight)
    .setFontColor(color)
    .setFontSize(size)
    .setFontLine("underline")
    .setWrap(true)
    .setVerticalAlignment("top")
    .setHorizontalAlignment(hAlign)
    .setRichTextValue(richText);

  // record used space and advance render pointer
  recordRenderSpace({ region, rowCount, colCount });
  region.advanceRenderPointer();

  return { renderedRowCount: rowCount, renderedColCount: colCount };
};

type RecordRenderSpaceParams = {
  region: RenderRegion;
  rowCount: number;
  colCount: number;
};

const recordRenderSpace = ({
  region,
  rowCount,
  colCount,
}: RecordRenderSpaceParams) => {
  switch (region.orientation) {
    case "row": {
      region.renderedColCount = colCount;
      region.renderedRowCount = Math.max(region.renderedRowCount, rowCount);
      break;
    }
    case "col": {
      region.renderedColCount = Math.max(region.renderedColCount, colCount);
      region.renderedRowCount = rowCount;
      break;
    }
    default:
      return assertUnreachable(region.orientation);
  }
};

/**
 * Concept:
 *
 * renderRegion(props, ({ props, children }) => {
 *   for (const )
 * })
 */

const advanceRenderPointer = (region: LayoutRegion, gutterN = 0) => {
  let rowOffset: number;
  let colOffset: number;

  // p sure only columns need carriage return as currently implemented?
  switch (region.orientation) {
    case "col": {
      [rowOffset, colOffset] = [
        region.renderedRowCount + gutterN,
        -region.pointerColOffset,
      ];

      region.renderedRowCount = 0;
      region.renderedColCount = 0;
      region.pointerColOffset = 0;
      break;
    }
    case "row": {
      [rowOffset, colOffset] = [0, region.renderedColCount + gutterN];
      region.renderedColCount = 0;
      region.pointerColOffset += colOffset;
      break;
    }
    default:
      return assertUnreachable(region.orientation);
  }

  region.renderPointer = region.renderPointer.offset(rowOffset, colOffset);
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
 * - [x] render header
 * - [ ] direct render grid of 8 text
 * - [ ] render a richtext segment in a string
 * - [ ] render a small grid
 * - [ ] auto-wrap render pointer when out of room for fixed width element
 * - [ ] auto-wrap for fluid width element
 */

export const getRenderRegionRange = (sheet: Sheet, region: LayoutRegionDef) => {
  const { colSpan, rowSpan } = region;

  const rowSpanLength = rowSpan.end
    ? rowSpan.end - rowSpan.start + 1
    : sheet.getMaxRows() - rowSpan.start + 1;

  const colSpanLength = colSpan.end
    ? colSpan.end - colSpan.start + 1
    : sheet.getMaxColumns() - colSpan.start + 1;

  return sheet.getRange(
    rowSpan.start,
    colSpan.start,
    rowSpanLength,
    colSpanLength,
  );
};

export const getRenderRegionContentRange = (
  sheet: Sheet,
  region: LayoutRegionDef,
) => {
  const { colSpan, rowSpan, padding } = region;

  if (!padding) return getLayoutRegionRange(sheet, region);

  const [colStart, colEnd] = padding?.includes("X")
    ? [colSpan.start + 1, colSpan.end ? colSpan.end - 1 : 0]
    : [colSpan.start, colSpan.end];

  const [rowStart, rowEnd] = padding?.includes("Y")
    ? [rowSpan.start + 1, rowSpan.end ? rowSpan.end - 1 : 0]
    : [rowSpan.start, rowSpan.end];

  const colSpanLength = colEnd
    ? colEnd - colStart + 1
    : sheet.getMaxColumns() - colStart + 1;

  const rowSpanLength = rowEnd
    ? rowEnd - rowStart + 1
    : sheet.getMaxRows() - rowStart + 1;

  return sheet.getRange(rowStart, colStart, rowSpanLength, colSpanLength);
};
