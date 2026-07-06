import pixelWidth from "string-pixel-width";

import type { LayoutRegionDef } from "./layout";
import {
  getLayoutRegionContentRange,
  getLayoutRegionRange,
  layoutConfig,
} from "./layout";
import { theme } from "./theme";
import { getCoverSheet } from "./utils";

type LayoutRegion = {
  def: LayoutRegionDef;
  range: Range;
  contentRange: Range;
  slug: LayoutRegionSlug;
  renderPointer: Range;
  contentRangePxWidth: number;
};

const layoutRegionCache: Record<string, LayoutRegion> = {};

type LayoutRegionSlug = keyof typeof layoutConfig.regions;
const getLayoutRegion = (
  sheet: Sheet,
  slug: LayoutRegionSlug,
): LayoutRegion => {
  if (!layoutRegionCache[slug]) {
    const def = layoutConfig.regions[slug];
    const range = getLayoutRegionRange(sheet, def);
    const contentRange = getLayoutRegionContentRange(sheet, def);
    const renderPointer = contentRange.getCell(1, 1);

    const cRangeStart = contentRange.getColumn();
    const contentRangePxWidth = Array(contentRange.getNumColumns())
      .fill(null)
      .reduce((acc, _, i) => {
        return acc + sheet.getColumnWidth(cRangeStart + i);
      });

    layoutRegionCache[slug] = {
      slug,
      def,
      range,
      contentRange,
      renderPointer,
      contentRangePxWidth,
    };
  }

  return layoutRegionCache[slug];
};

const debugLogRegion = (region: LayoutRegion) => {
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

type Orientation = "row" | "col";

export const renderSidebarContent = () => {
  const coverSheet = getCoverSheet();
  const region = getLayoutRegion(coverSheet, "sidebar");

  renderToRegion(region, "col");
};

export const renderToRegion = (
  region: LayoutRegion,
  orientation: Orientation,
) => {
  wipeRegion(region);

  let renderedRowCount = 0;

  // TODO: row orientation work?
  const advanceRenderPointer = (gutterRows = 0) => {
    const [rowOffset, colOffset] =
      orientation === "col"
        ? [renderedRowCount + gutterRows, 0]
        : [0, 1 + gutterRows];

    region.renderPointer = region.renderPointer.offset(rowOffset, colOffset);
    renderedRowCount = 0;
  };

  const renderSectionHeader = (text: string) =>
    renderText(region, text, {
      weight: "bold",
      color: theme.colors.sidebarHeader,
    });

  renderedRowCount += renderSectionHeader("Legend");
  advanceRenderPointer();

  renderedRowCount += renderText(region, "■ To Democrats", {
    color: theme.colors.parties.dem,
  });
  advanceRenderPointer();

  renderedRowCount += renderText(region, "■ To Republicans", {
    color: theme.colors.parties.rep,
  });
  advanceRenderPointer();

  renderedRowCount += renderText(region, "■ Non-Coded", {
    color: theme.colors.parties.nonCoded,
  });
  advanceRenderPointer(2);

  renderedRowCount += renderSectionHeader("Method Notes");
  advanceRenderPointer();

  renderedRowCount += renderText(
    region,
    "Scale: Shared uses the same axis range across cycles. Individual lets each cycle use its own range.",
  );
  advanceRenderPointer(1);

  renderedRowCount += renderText(
    region,
    "Non-Coded = Total Contributions − To Democrats − To Republicans.",
  );
  advanceRenderPointer();

  renderedRowCount += renderText(
    region,
    "It does not mean politically neutral.",
  );
  advanceRenderPointer(2);

  renderedRowCount += renderSectionHeader("Sources");
  advanceRenderPointer();

  renderedRowCount += renderText(region, "Contributions Data:", {
    weight: "bold",
  });
  advanceRenderPointer();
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
  const textHeightPx = estimateTextRenderHeight(containerWidthPx, text);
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

type RenderTextOpts = {
  size?: number;
  color?: string;
  weight?: FontWeight;
};

// TODO: explore SpreadsheetApp text styles?
const renderText = (
  region: LayoutRegion,
  text: string,
  opts?: RenderTextOpts,
) => {
  const size = opts?.size ?? region.def.defaultFontSize ?? 10;
  const color = opts?.color ?? region.def.defaultFontColor ?? null;
  const weight = opts?.weight ?? "normal";

  // use set options API?
  const rowCount = getTextRenderRowCount(region, text);
  const colCount = region.contentRange.getWidth();

  region.renderPointer
    .offset(0, 0, rowCount, colCount)
    .merge()
    .setFontWeight(weight)
    .setFontColor(color)
    .setFontSize(size)
    .setWrap(true)
    .setVerticalAlignment("top")
    .setValue(text);

  return rowCount;
};

const renderBox = (
  region: LayoutRegion,
  gutter: number,
  children: Array<(...args: unknown[]) => unknown>,
) => {};
