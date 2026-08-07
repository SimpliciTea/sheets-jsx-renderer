export const getNamedRange = (name: string) => {
  const rootSheet = getRootSheet();

  const range = rootSheet.getRangeByName(name);
  if (!range) throw new Error(`Expected named range: '${name}', found null`);

  return range;
};

/** Note: Does not filter; avoid unbounded ranges. */
export const getColValuesFromRange = <
  T extends number | boolean | string | Date,
>(
  range: Range,
  colNumber: number,
  skipHeaderRow = false,
): T[] =>
  range
    .getValues()
    .slice(skipHeaderRow ? 1 : 0)
    .map((row) => row[colNumber - 1]);

let rootSheetRef: Spreadsheet | null = null;
export const getRootSheet = () => {
  if (!rootSheetRef) rootSheetRef = SpreadsheetApp.getActiveSpreadsheet();
  return rootSheetRef;
};

let coverSheetRef: Sheet | null = null;
export const getCoverSheet = () => {
  if (!coverSheetRef) coverSheetRef = getRootSheet().getSheets()[0];
  return coverSheetRef;
};

const SCRATCH_SHEET_SLUG = "_super_secret_garden";

let scratchSheetRef: Sheet | null = null;
export const getScratchSheet = () => {
  if (!scratchSheetRef) {
    const rootSheet = getRootSheet();
    scratchSheetRef = rootSheet.getSheetByName(SCRATCH_SHEET_SLUG);

    if (!scratchSheetRef) {
      scratchSheetRef = rootSheet.insertSheet(SCRATCH_SHEET_SLUG);
      scratchSheetRef.hideSheet();
    }
  }

  return scratchSheetRef;
};

const sheetRefs: Record<string, Sheet> = {};
export const getNamedSheet = (name: string) => {
  if (!sheetRefs[name]) {
    const sheet = getRootSheet().getSheetByName(name);
    if (!sheet) throw new Error(`Could not find sheet by name: '${name}'`);

    sheetRefs[name] = sheet;
  }

  return sheetRefs[name];
};

type A1Tuple = [col: string, row?: number] | [row: number];
type MaybeA1Tuple = [col?: string, row?: number] | [col?: number];
export const makeA1 = (
  startComponent: A1Tuple,
  endComponent?: MaybeA1Tuple,
) => {
  const start = startComponent.filter((v) => v !== undefined).join("");
  const end = endComponent?.filter((v) => v !== undefined).join("");

  return end ? `${start}:${end}` : start;
};

export const colAToN = (colA: string) => {
  if (!/^[A-Z]+$/.test(colA))
    throw new Error(`Expected column a1 identifier, received: ${colA}`);

  return colA
    .split("")
    .reverse()
    .reduce((acc, charStr, pow) => {
      const count = charStr.charCodeAt(0) - 64;
      return acc + Math.pow(26, pow) * count;
    }, 0);
};

export const colNToA = (colN: number) => {
  if (colN < 1) throw new Error(`Expected column n > 0, received: ${colN}`);

  let colA = "";
  let n = colN;

  while (n > 0) {
    n -= 1;
    colA = String.fromCharCode(65 + (n % 26)) + colA;
    n = Math.floor(n / 26);
  }

  return colA;
};

export const maybeColAToN = (colA?: string) =>
  colA ? colAToN(colA) : undefined;

export const assertUnreachable = (value: never): never => {
  throw new Error(`Unreachable code block: ${String(value)}`);
};

export const wipeRange = (range: Range) => {
  range.clear();
  range.breakApart();
};

export const typedKeys = <T extends Record<string, unknown>>(obj: T) =>
  Object.keys(obj) as Array<keyof T>;

export const blendHexColors = (
  foreground: string,
  background: string,
  alpha: number,
): string => {
  const parse = (hex: string) => {
    const value = hex.replace("#", "");

    return [
      Number.parseInt(value.slice(0, 2), 16),
      Number.parseInt(value.slice(2, 4), 16),
      Number.parseInt(value.slice(4, 6), 16),
    ] as const;
  };

  const fg = parse(foreground);
  const bg = parse(background);

  const mixed = fg.map((channel, index) =>
    Math.round(channel * alpha + bg[index] * (1 - alpha)),
  );

  return `#${mixed
    .map((channel) => channel.toString(16).padStart(2, "0"))
    .join("")}`;
};

let id = 0;
const idsBySlug: Record<string, number> = {};
export const getIncrementingId = (slug?: string) => {
  if (!slug) return ++id;

  if (!idsBySlug[slug]) idsBySlug[slug] = 0;
  return ++idsBySlug[slug];
};

export const clearAllCharts = (sheet: Sheet) => {
  const existingCharts = sheet.getCharts();

  // TODO: probably find a way to make sure we're only removing charts we own?
  //       OR always wipe everything so builds are just deterministic for cover sheet always?

  // const cycleCharts = existingCharts.filter((chart) => {
  //   const title = chart.getOptions().get("title");
  //   return [
  //     "Top 40 Individual Megadonors",
  //     "Totals from Top 100 Individuals",
  //   ].includes(title);
  // });

  // clear existing cycle charts
  for (const chart of existingCharts) {
    sheet.removeChart(chart);
  }
};

export const getWholeSheetRange = (sheet: Sheet) => {
  return sheet.getRange(1, 1, sheet.getMaxRows(), sheet.getMaxColumns());
};

export const clearAppliedSheetFormatting = (sheet: Sheet) => {
  sheet.clearFormats();
  sheet.setFrozenRows(0);
  sheet.setFrozenColumns(0);
  sheet.setHiddenGridlines(false);
  sheet.setColumnWidths(1, sheet.getMaxColumns(), 100);
  sheet.setRowHeightsForced(1, sheet.getMaxRows(), 21);
  sheet.clearContents();

  const wholeSheetRange = getWholeSheetRange(sheet);
  wholeSheetRange.breakApart();
};

// reset everything to baseline
export const wipeSheet = (sheet: Sheet) => {
  clearAllCharts(sheet);
  clearAppliedSheetFormatting(sheet);
};
