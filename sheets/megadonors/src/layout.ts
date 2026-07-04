import { KnownError } from "./errors";
import { debugLog } from "./logging";
import { renderSidebarContent } from "./sidebar-content";
import { theme } from "./theme";
import { colAToN, getCoverSheet } from "./utils";

/**
 * Notes/thoughts:
 * - dynamic max col no. based on fixed range width and 10mil cell count? (worksheet-wide :S)
 * - diffing applied layout/theming?
 * - batch api pivot?
 * - clearing existing layout/theming sheet-wide before applying new layout?
 */
const DEFAULT_ROW_HEIGHT = 10 as const;
const DEFAULT_COL_WIDTH = 100 as const;
const DEFAULT_PAD_SIZE = 10 as const;

type AxisSizingSpan = {
  start: number;
  end?: number;
  cellSize: number;
  pad?: number;
};

type AxisSpan = {
  start: number;
  end?: number;
};

export type LayoutRegionDef = {
  colSpan: AxisSpan;
  rowSpan: AxisSpan;
  padding?: "X" | "Y" | "XY";
  bgColor?: string;
  defaultFontColor?: string;
  defaultFontSize?: number;
};

type LayoutConfig = {
  colSizing: Record<string, AxisSizingSpan>;
  rowSizing: Record<string, AxisSizingSpan>;
  regions: Record<string, LayoutRegionDef>;
};

// TODO: swap sizing to use colWidth, rowHeight instead of cellSize - clarity
export const layoutConfig = {
  colSizing: {
    sidebar: {
      start: colAToN("A"),
      end: colAToN("R"),
      cellSize: 14,
      pad: DEFAULT_PAD_SIZE,
    },
    content: {
      start: colAToN("S"),
      cellSize: DEFAULT_COL_WIDTH,
      pad: DEFAULT_PAD_SIZE,
    },
  },
  rowSizing: {
    sheet: { start: 1, cellSize: DEFAULT_ROW_HEIGHT, pad: DEFAULT_PAD_SIZE },
  },
  regions: {
    sidebar: {
      colSpan: { start: colAToN("A"), end: colAToN("R") },
      rowSpan: { start: 1 },
      bgColor: theme.colors.sidebarBg,
      defaultFontColor: theme.colors.textHighlight,
      padding: "XY",
    },
    content: {
      colSpan: { start: colAToN("S") },
      rowSpan: { start: 1 },
      bgColor: theme.colors.pageBg,
    },
  },
} as const satisfies LayoutConfig;

// TODO: diff existing layout dims
export const applyDashboardLayout = () => {
  const { colTuples, rowTuples } = parseLayoutTuples();

  const coverSheet = getCoverSheet();
  // const testbedSheet = getNamedSheet("Testbed");

  clearAppliedSheetFormatting(coverSheet);

  applyAxisSizing(coverSheet, colTuples, rowTuples);
  applyGlobalFormatting(coverSheet);

  for (const region of Object.values(layoutConfig.regions)) {
    applyRegionFormatting(coverSheet, region);
  }

  renderSidebarContent();
};

const parseLayoutTuples = () => {
  const colTuples: AxisSpanTuple[] = [];
  const rowTuples: AxisSpanTuple[] = [];

  const { colSizing, rowSizing } = layoutConfig;

  for (const [slug, span] of Object.entries(colSizing)) {
    colTuples.push(...parseAxisSpanTuples(span, `${slug}-cols`));
  }
  for (const [slug, span] of Object.entries(rowSizing)) {
    rowTuples.push(...parseAxisSpanTuples(span, `${slug}-rows`));
  }

  const conflicts = [colTuples, rowTuples].flatMap(
    sortAndValidateLayoutTupleSet,
  );

  if (conflicts.length) {
    throw new KnownError(`LayoutRegion configurations conflicts detected`, {
      conflicts,
    });
  }

  return { colTuples, rowTuples };
};

type AxisSpanTuple = [
  start: number,
  span: number, // 0 span === unbounded
  cellSize: number,
  tag?: string,
];

const parseAxisSpanTuples = (axisSpan: AxisSizingSpan, tag?: string) => {
  const tuples: AxisSpanTuple[] = [];

  const { start, end, cellSize, pad } = axisSpan;

  const span = end === undefined ? 0 : end - start + 1;

  // no padding? easy single tuple
  if (!pad) {
    tuples.push([start, span, cellSize]);
  }

  // if padding, padding gets own tuple on either side of range (inclusive)
  if (pad) {
    tuples.push([start, 1, pad]);

    if (end) {
      tuples.push([start + 1, span - 2, cellSize]);
      tuples.push([end, 1, pad]);
    } else {
      tuples.push([start + 1, 0, cellSize]);
    }
  }

  if (tag?.includes("col")) debugLog({ axisSpan, tuples });

  // append tags and return
  return tuples.map((tuple) => {
    tuple[3] = tag;
    return tuple;
  });
};

type LayoutRegionConflict = {
  tuples: AxisSpanTuple[];
  reason: string;
};
// TODO: Only final sizing tuple (or tuples with same start pos) in range may be unbounded?
const sortAndValidateLayoutTupleSet = (tupleSet: AxisSpanTuple[]) => {
  const conflicts: LayoutRegionConflict[] = [];

  tupleSet.sort(([aStart], [bStart]) => aStart - bStart);

  for (const [i, tuple] of tupleSet.entries()) {
    const [start, span, cellSize] = tuple;

    // unbounded span must be final span in definition set
    if (!span) {
      if (i !== tupleSet.length - 1) {
        conflicts.push({
          tuples: tupleSet.slice(i),
          reason: "Unbounded span must be last span of axis",
        });
        continue;
      }
    }

    const end = start + span - 1;

    for (const nextTuple of tupleSet.slice(i + 1)) {
      const [nextStart, _, nextCellSize] = nextTuple;

      if (end < nextStart) break;

      if (cellSize !== nextCellSize) {
        conflicts.push({
          tuples: [tuple, nextTuple],
          reason: "cell size mismatch",
        });
      }
    }
  }

  return conflicts;
};

const applyAxisSizing = (
  sheet: Sheet,
  colTuples: AxisSpanTuple[],
  rowTuples: AxisSpanTuple[],
) => {
  // reset to baseline first
  clearAppliedSheetFormatting(sheet);

  // then apply currently configured layout
  for (const [start, span, cellSize] of colTuples) {
    const resolvedSpan = span ? span : sheet.getMaxColumns() - start + 1;
    sheet.setColumnWidths(start, resolvedSpan, cellSize);
  }

  for (const [start, span, cellSize] of rowTuples) {
    const resolvedSpan = span ? span : sheet.getMaxRows() - start + 1;
    sheet.setRowHeightsForced(start, resolvedSpan, cellSize);
  }
};

export const getLayoutRegionRange = (sheet: Sheet, region: LayoutRegionDef) => {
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
const applyRegionFormatting = (sheet: Sheet, region: LayoutRegionDef) => {
  const range = getLayoutRegionRange(sheet, region);

  range.setBackground(region.bgColor ?? null);
  range.setFontColor(region.defaultFontColor ?? null);
};
