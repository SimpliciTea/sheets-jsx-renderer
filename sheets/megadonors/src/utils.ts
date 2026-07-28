import { getColWidth, getRowHeight } from "./layout";

export const getNamedRange = (name: string) => {
  const rootSheet = getRootSheet();

  const range = rootSheet.getRangeByName(name);
  if (!range) throw new Error(`Expected named range: '${name}', found null`);

  return range;
};

export const getColFromRange = <T extends number | boolean | string | Date>(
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
  range.clearContent();
  range.breakApart();
};

export const getColSpanWidthPx = (startCol: number, colSpan: number) =>
  Array.from({ length: colSpan }, (_, i) => getColWidth(startCol + i)).reduce(
    (acc, curr) => acc + curr,
  );

export const getRowSpanHeightPx = (startRow: number, rowSpan: number) =>
  Array.from({ length: rowSpan }, (_, i) => getRowHeight(startRow + i)).reduce(
    (acc, curr) => acc + curr,
  );

export const pxToColSpan = (px: number, startCol: number) => {
  let pointerCol = startCol;
  let acc = getColWidth(startCol);

  while (acc < px) acc += getColWidth(++pointerCol);

  return pointerCol - startCol + 1;
};

export const pxToRowSpan = (px: number, startRow: number) => {
  let pointerRow = startRow;
  let acc = getRowHeight(startRow);

  while (acc < px) acc += getRowHeight(++pointerRow);

  return pointerRow - startRow + 1;
};
