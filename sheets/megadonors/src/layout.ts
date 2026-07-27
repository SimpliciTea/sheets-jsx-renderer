// import { renderSidebarContent } from "./sidebar-content";
// import { renderSidebarContentFoo } from "./components-attempt";
import { renderSidebarContentBar } from "./box-primitive-attempt";
import { KnownError } from "./errors";
import { debugLog } from "./logging";
import { theme } from "./theme";
import type { ColA } from "./types";
import { colAToN, getCoverSheet } from "./utils";

/**
 * Notes/thoughts:
 * - dynamic max col no. based on fixed range width and 10mil cell count? (worksheet-wide :S)
 * - diffing applied layout/theming?
 * - batch api pivot?
 * - clearing existing layout/theming sheet-wide before applying new layout?
 */

/**
 * TODO: move style objects into proper Sheets style objs?
 */
const DEFAULT_ROW_HEIGHT = 3 as const;
const DEFAULT_COL_WIDTH = 100 as const;
const DEFAULT_PAD_SIZE = 10 as const;

export let sortedColTuples: AxisSpan[] = [];
export let sortedRowTuples: AxisSpan[] = [];

export type Orientation = "row" | "col";
export type HAlign = "left" | "center" | "right" | "normal";
export type VAlign = "top" | "middle" | "bottom";
export type FontLine = "underline" | "line-through" | "none";

export type LayoutRegionDef = {
  colSpan: SimpleAxisSpan;
  rowSpan: SimpleAxisSpan;
  orientation: Orientation;
  padding?: "X" | "Y" | "XY";
  bgColor?: string;
  defaultFontColor?: string;
  defaultFontSize?: number;
  defaultLinkColor?: string;
  defaultHAlign?: HAlign;
  defaultVAlign?: VAlign;
};

type RowSpanSizingDef = {
  start: number;
  end?: number;
  padHeight?: number;
  rowHeight: number;
};

type ColSpanSizingDef = {
  start: ColA;
  end?: ColA;
  padWidth?: number;
  colWidth: number;
};

type LayoutConfig = {
  colSizing: Record<string, ColSpanSizingDef>;
  rowSizing: Record<string, RowSpanSizingDef>;
};

type RegionConfig = Record<string, LayoutRegionDef>;

type SimpleAxisSpan = { start: number; end?: number };

export const layoutConfig = {
  colSizing: {
    sidebar: {
      start: "A",
      end: "R",
      colWidth: 14,
      padWidth: DEFAULT_PAD_SIZE,
    },
    content: {
      start: "S",
      colWidth: DEFAULT_COL_WIDTH,
      padWidth: DEFAULT_PAD_SIZE,
    },
  },
  rowSizing: {
    sheet: {
      start: 1,
      rowHeight: DEFAULT_ROW_HEIGHT,
      padHeight: DEFAULT_PAD_SIZE,
    },
  },
} as const satisfies LayoutConfig;

// TODO: rethink region configs - just layout boxes via renderer path instead?
export const regionConfig = {
  sidebar: {
    colSpan: { start: colAToN("A"), end: colAToN("R") },
    rowSpan: { start: 1 },
    bgColor: theme.colors.sidebarBg,
    defaultFontColor: theme.colors.textHighlight,
    defaultLinkColor: theme.colors.sidebarLink,
    defaultVAlign: "middle",
    padding: "XY",
    orientation: "col",
  },
  content: {
    colSpan: { start: colAToN("S") },
    rowSpan: { start: 1 },
    bgColor: theme.colors.pageBg,
    defaultVAlign: "top",
    orientation: "col",
  },
} as const satisfies RegionConfig;

type LayoutRegionSlug = keyof typeof regionConfig;

let colWidths: number[];
let rowHeights: number[];

let colWidthsTailUnbounded = false;
let rowHeightsTailUnbounded = false;

// TODO: diff existing layout dims
export const applyDashboardLayout = () => {
  const { colSpans, rowSpans } = parseLayoutConfig();

  const coverSheet = getCoverSheet();
  // const testbedSheet = getNamedSheet("Testbed");

  clearAppliedSheetFormatting(coverSheet);

  applyAxisSizing(coverSheet, colSpans, rowSpans);
  applyGlobalFormatting(coverSheet);

  for (const region of Object.values(regionConfig)) {
    applyRegionFormatting(coverSheet, region);
  }

  // renderSidebarContent();
  // renderSidebarContentFoo();
  renderSidebarContentBar();
};

const makeSparseSizeLookupArray = (
  axis: "cols" | "rows",
  spans: AxisSpan[],
): number[] => {
  const out: number[] = [];

  for (const { start, end, size } of spans) {
    // unbounded (post-validate) means final span; push 1 entry, then set unbounded flag
    if (!end) {
      out[start] = size;
      if (axis === "cols") {
        colWidthsTailUnbounded = true;
      } else {
        rowHeightsTailUnbounded = true;
      }
    } else {
      for (let i = start; i <= end; i++) out[i] = size;
    }
  }

  return out;
};

// cols array is both congiguous till the last defined region,
// and values start at 1-index to match column lookup.

// two col layout:
// [_, 10, 10]
// colWidths.length === 3;

// coln == 2;
// colN == colWidths.length - 1;
// can index.

// colN == 3;
// colN == colWidths.length;
// can't index;
export const getColWidth = (colN: number) => {
  if (!colWidths) parseLayoutConfig();

  // if past end, return tail if unbounded, default if bounded, on given axis
  if (colN > colWidths.length - 1) {
    return colWidthsTailUnbounded
      ? colWidths[colWidths.length - 1]
      : DEFAULT_COL_WIDTH;
  }

  return colWidths[colN];
};

export const getRowHeight = (rowN: number) => {
  if (!rowHeights) parseLayoutConfig();

  // if past end, return tail if unbounded, default if bounded, on given axis
  if (rowN > rowHeights.length - 1) {
    return rowHeightsTailUnbounded
      ? rowHeights[rowHeights.length - 1]
      : DEFAULT_COL_WIDTH;
  }

  return rowHeights[rowN];
};

const parseLayoutConfig = () => {
  const colSpans: AxisSpan[] = [];
  const rowSpans: AxisSpan[] = [];

  const { colSizing, rowSizing } = layoutConfig;

  for (const [slug, span] of Object.entries(colSizing)) {
    colSpans.push(...parseAxisSpans(span, `${slug}-cols`));
  }
  for (const [slug, span] of Object.entries(rowSizing)) {
    rowSpans.push(...parseAxisSpans(span, `${slug}-rows`));
  }

  const conflicts = [colSpans, rowSpans].flatMap(
    sortAndValidateAxisSpans, // sort side-effect
  );

  sortedColTuples = colSpans;
  sortedRowTuples = rowSpans;

  if (conflicts.length) {
    throw new KnownError(`LayoutRegion configuration conflicts detected`, {
      conflicts,
    });
  }

  colWidths = makeSparseSizeLookupArray("cols", colSpans);
  rowHeights = makeSparseSizeLookupArray("rows", rowSpans);

  return { colSpans, rowSpans };
};

type AxisSpan = {
  start: number;
  end?: number;
  span?: number;
  size: number;
  tag?: string;
};

const isColSpanSizingDef = (
  def: RowSpanSizingDef | ColSpanSizingDef,
): def is ColSpanSizingDef => "colWidth" in def;

const parseAxisSpans = (
  def: ColSpanSizingDef | RowSpanSizingDef,
  tag?: string,
) => {
  const spans: AxisSpan[] = [];

  const [start, end, size, pad] = isColSpanSizingDef(def)
    ? [
        colAToN(def.start),
        def.end ? colAToN(def.end) : undefined,
        def.colWidth,
        def.padWidth,
      ]
    : [def.start, def.end, def.rowHeight, def.padHeight];

  const span = end ? end - start + 1 : undefined;
  const isBounded = !!span && !!end;

  // no padding? easy single span
  if (!pad) {
    spans.push({ start, end, span, size, tag });
  }

  // if padding, padding gets own span on either side of range (inclusive)
  if (pad) {
    spans.push({
      start,
      end: start,
      span: 1,
      size: pad,
      tag: `${tag}-pad-start`,
    });

    if (isBounded) {
      spans.push({
        start: start + 1,
        end: end - 1,
        span: span - 2,
        size,
        tag: `${tag}-content`,
      });
      spans.push({
        start: end,
        end: end,
        span: 1,
        size: pad,
        tag: `${tag}-pad-end`,
      });
    } else {
      spans.push({ start: start + 1, size, tag: `${tag}-unbounded-spill` });
    }
  }

  return spans;
};

type AxisSpanConflict = {
  spans: AxisSpan[];
  reason: string;
};

const sortAndValidateAxisSpans = (spans: AxisSpan[]) => {
  const conflicts: AxisSpanConflict[] = [];

  spans.sort((a, b) => a.start - b.start);

  // for each tuple, step forward and ensure following tuples don't define conflicting sizes
  for (const [i, span] of spans.entries()) {
    const { end, size } = span;

    // unbounded span must be final span in definition set
    if (!end) {
      if (i !== spans.length - 1) {
        conflicts.push({
          spans: spans.slice(i),
          reason: "Unbounded span must be last span of axis",
        });
      }
    } else {
      for (const nextSpan of spans.slice(i + 1)) {
        const { start: nextStart, size: nextSize } = nextSpan;

        if (end < nextStart) break;

        if (size !== nextSize) {
          conflicts.push({
            spans: [span, nextSpan],
            reason: "cell size mismatch",
          });
        }
      }
    }
  }

  return conflicts;
};

const applyAxisSizing = (
  sheet: Sheet,
  colTuples: AxisSpan[],
  rowTuples: AxisSpan[],
) => {
  // reset to baseline first
  clearAppliedSheetFormatting(sheet);

  // then apply currently configured layout
  for (const { start, span, size } of colTuples) {
    const resolvedSpan = span ? span : sheet.getMaxColumns() - start + 1;
    sheet.setColumnWidths(start, resolvedSpan, size);
  }

  for (const { start, span, size } of rowTuples) {
    const resolvedSpan = span ? span : sheet.getMaxRows() - start + 1;
    sheet.setRowHeightsForced(start, resolvedSpan, size);
  }
};

const derefRegion = (
  ref: LayoutRegionDef | LayoutRegionSlug,
): LayoutRegionDef => {
  if (typeof ref !== "string") return ref;
  return regionConfig[ref];
};

export const getLayoutRegionRange = (
  sheet: Sheet,
  regionRef: LayoutRegionDef | LayoutRegionSlug,
) => {
  const { colSpan, rowSpan } = derefRegion(regionRef);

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

export const getLayoutRegionContentRange = (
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

const getWholeSheetRange = (sheet: Sheet) => {
  return sheet.getRange(1, 1, sheet.getMaxRows(), sheet.getMaxColumns());
};

// reset everything to baseline
const clearAppliedSheetFormatting = (sheet: Sheet) => {
  sheet.clearFormats();
  sheet.setFrozenRows(0);
  sheet.setFrozenColumns(0);
  sheet.setHiddenGridlines(!theme.settings.gridlinesVisible);
  sheet.setColumnWidths(1, sheet.getMaxColumns(), DEFAULT_COL_WIDTH);
  sheet.setRowHeightsForced(1, sheet.getMaxRows(), DEFAULT_ROW_HEIGHT);

  const wholeSheetRange = getWholeSheetRange(sheet);
  wholeSheetRange.breakApart();
};

// apply sheet-wide theme settings
const applyGlobalFormatting = (sheet: Sheet) => {
  sheet.setHiddenGridlines(!theme.settings.gridlinesVisible);
};

// apply region-specific formatting
// TODO: replace with styling helpers
const applyRegionFormatting = (sheet: Sheet, region: LayoutRegionDef) => {
  const range = getLayoutRegionRange(sheet, region);

  range.setBackground(region.bgColor ?? null);
  range.setFontColor(region.defaultFontColor ?? null);
  range.setHorizontalAlignment(region.defaultHAlign ?? null);
  range.setVerticalAlignment(region.defaultVAlign ?? null);

  if (region.defaultFontSize) {
    range.setFontSize(region.defaultFontSize);
  }
};
