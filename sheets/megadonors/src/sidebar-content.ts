import pixelWidth from "string-pixel-width";
import type { LayoutRegionDef, Orientation } from "./layout";
import {
  getLayoutRegionContentRange,
  getLayoutRegionRange,
  regionConfig,
} from "./layout";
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
export const getLayoutRegion = (
  sheet: Sheet,
  slug: LayoutRegionSlug,
): LayoutRegion => {
  if (!layoutRegionCache[slug]) {
    const def = regionConfig[slug];
    const range = getLayoutRegionRange(sheet, def);
    const contentRange = getLayoutRegionContentRange(sheet, def);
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
  }

  return layoutRegionCache[slug];
};

const _debugLogRegion = (region: LayoutRegion) => {
  console.log({
    ...region,
    range: region.range.getA1Notation(),
    contentRange: region.range.getA1Notation(),
    renderPointer: region.renderPointer.getA1Notation(),
  });
};

const wipeRegion = (region: LayoutRegion) => {
  region.range.clearContent();
  region.range.breakApart();
};

export const renderSidebarContent = () => {
  const coverSheet = getCoverSheet();
  const region = getLayoutRegion(coverSheet, "sidebar");

  renderToRegion(region);
};

export const renderToRegion = (region: LayoutRegion) => {
  wipeRegion(region);

  const renderSectionHeader = (text: string) =>
    renderText(region, text, {
      weight: "bold",
      color: theme.colors.sidebarHeader,
    });

  renderSectionHeader("Legend");

  renderText(region, "■ To Democrats", {
    color: theme.colors.parties.dem,
  });

  renderText(region, "■ To Republicans", {
    color: theme.colors.parties.rep,
  });

  renderText(region, "■ Non-Coded", {
    color: theme.colors.parties.nonCoded,
  });

  region.advanceRenderPointer(2);

  renderSectionHeader("Method Notes");

  renderText(
    region,
    "Scale: Shared uses the same axis range across cycles. Individual lets each cycle use its own range.",
  );

  region.advanceRenderPointer(1);

  renderText(
    region,
    "Non-Coded = Total Contributions − To Democrats − To Republicans.",
  );

  renderText(region, "It does not mean politically neutral.");

  region.advanceRenderPointer(2);

  renderSectionHeader("Sources");

  renderText(region, "Contributions Data:", {
    weight: "bold",
  });

  // grid imperative first
  region.orientation = "row";
  for (const year of [2024, 2022, 2020, 2018]) {
    renderLink({
      region,
      text: year.toString(),
      href: makeCycleUrl(year),
      opts: { hAlign: "center", colCount: 4 },
    });
  }
  region.orientation = "col";
  region.advanceRenderPointer();

  region.orientation = "row";
  for (const year of [2024, 2022, 2020, 2018]) {
    renderLink({
      region,
      text: year.toString(),
      href: makeCycleUrl(year),
      opts: { hAlign: "center", colCount: 4 },
    });
  }
  region.orientation = "col";
  region.advanceRenderPointer();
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
  size = 10,
) => {
  const textHeightPx = estimateTextRenderHeight(containerWidthPx, text, size);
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

type TextHAlign = "left" | "center" | "right" | "normal";

type RenderTextOpts = {
  size?: number;
  color?: string;
  weight?: FontWeight;
  colCount?: number;
  hAlign?: TextHAlign;
};

// TODO: explore SpreadsheetApp text styles?
const renderText = (
  region: LayoutRegion,
  text: string,
  opts?: RenderTextOpts,
) => {
  // collect config w. fallback defaults
  const colCount = opts?.colCount ?? region.contentRange.getWidth();
  const size = opts?.size ?? region.def.defaultFontSize ?? 10;
  const color = opts?.color ?? region.def.defaultFontColor ?? null;
  const weight = opts?.weight ?? "normal";
  const hAlign = opts?.hAlign ?? "normal";

  // use set options API?
  const rowCount = getTextRenderRowCount(
    region.renderPointer,
    region.contentRangePxWidth,
    text,
    size,
  );

  // render the stuff
  region.renderPointer
    .offset(0, 0, rowCount, colCount)
    .merge()
    .setFontWeight(weight)
    .setFontColor(color)
    .setFontSize(size)
    .setWrap(true)
    .setVerticalAlignment("top")
    .setHorizontalAlignment(hAlign)
    .setValue(text);

  // record used space and advance render pointer
  recordRenderSpace({ region, rowCount, colCount });
  region.advanceRenderPointer();

  return { renderedRowCount: rowCount, renderedColCount: colCount };
};

type RenderLinkParams = {
  region: LayoutRegion;
  text: string;
  href: string;
  opts?: RenderTextOpts;
};

const renderLink = ({ region, text, href, opts }: RenderLinkParams) => {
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
  region: LayoutRegion;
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
