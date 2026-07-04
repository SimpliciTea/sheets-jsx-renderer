import pixelWidth from "string-pixel-width";

import type { LayoutRegionDef } from "./layout";
import {
  getLayoutRegionContentRange,
  getLayoutRegionRange,
  layoutConfig,
} from "./layout";
import { theme } from "./theme";
import { debugLog, getCoverSheet, getNamedSheet } from "./utils";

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

const clearTestTarget = () => {
  getLayoutRegion(getCoverSheet(), "sidebar").range.clearContent();
  getLayoutRegion(getCoverSheet(), "sidebar").range.breakApart();
};

type Orientation = "row" | "col";

export const renderSidebarContent = () => {
  const coverSheet = getCoverSheet();

  // TODO: drop post testing
  clearTestTarget();

  const region = getLayoutRegion(coverSheet, "sidebar");

  debugLogRegion(region);

  let orientation: Orientation = "row";
  let gutter = 1;

  const advanceRenderPointer = () => {
    const [rowOffset, colOffset] =
      orientation === "col" ? [1 + gutter, 0] : [0, 1 + gutter];

    region.renderPointer = region.renderPointer.offset(rowOffset, colOffset);
  };

  const getRenderPos = () => [
    region.renderPointer.getRow(),
    region.renderPointer.getColumn(),
  ];

  orientation = "col";

  const [regionWidth, regionHeight] = [
    region.contentRange.getWidth(),
    region.contentRange.getHeight(),
  ];

  // imperative first pass: render a styled header text component
  gutter = 0;

  region.renderPointer
    .setBackground("red")
    .setValue("Legend")
    .setFontWeight("bold")
    .setFontColor(theme.colors.sidebarHeader);

  advanceRenderPointer();

  region.renderPointer
    .setBackground("red")
    .setValue("■ To Democrats")
    .setFontColor(theme.colors.parties.dem);

  advanceRenderPointer();

  region.renderPointer
    .setBackground("red")
    .setValue("■ To Republicans")
    .setFontColor(theme.colors.parties.dem);

  advanceRenderPointer();

  region.renderPointer
    .setBackground("red")
    .setValue("■ Non-Coded")
    .setFontColor(theme.colors.parties.dem);

  gutter = 1;
  advanceRenderPointer();
  gutter = 0;

  region.renderPointer
    .setBackground("red")
    .setValue("Method Notes")
    .setFontWeight("bold")
    .setFontColor(theme.colors.sidebarHeader);

  advanceRenderPointer();
  gutter = 1;

  const pText =
    "Scale: Shared uses the same axis range across cycles. Individual lets each cycle use its own range.";
  const pHeight = estimateTextRenderHeight(region, pText);
  const rowCount = getLocalFittingRowCount(region, pHeight);
  console.log({ pHeight, pText, rowCount });
  region.renderPointer
    .offset(0, 0, rowCount, regionWidth)
    .merge()
    .setWrap(true)
    .setBackground("red")
    .setValue(pText);

  advanceRenderPointer();

  region.renderPointer
    .setBackground("red")
    .setValue(
      "Non-Coded = Total Contributions − To Democrats − To Republicans.",
    );
};

const fudgeFactor = 1.1;
const lineHeightRatioAssumption = 1.5;

const estimateTextRenderHeight = (
  region: LayoutRegion,
  text: string,
  size = 10,
) => {
  const containerWidth = region.contentRangePxWidth;
  const textWidth = pixelWidth(text, { font: "arial", size });

  const lineCount = Math.ceil((textWidth * fudgeFactor) / containerWidth);

  return lineCount * size * lineHeightRatioAssumption;
};

const getLocalFittingRowCount = (
  region: LayoutRegion,
  textHeightPx: number,
) => {
  const sheet = region.renderPointer.getSheet();

  const startRow = region.renderPointer.getRow();
  let pointer = startRow;
  let acc = sheet.getRowHeight(startRow);

  while (acc < textHeightPx) {
    pointer++;
    acc += sheet.getRowHeight(pointer);
  }

  return pointer - startRow + 1;
};
