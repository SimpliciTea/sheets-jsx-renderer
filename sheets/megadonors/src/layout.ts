import type { ColA } from './types';
import { colAToN, getCoverSheet, getRootSheet, makeA1, maybeColAToIndex } from "./utils";

/**
 * Notes/thoughts:
 * - dynamic max col no. based on fixed range width and 10mil cell count? (worksheet-wide :S)
 */

const DEFAULT_COL_WIDTH = 100;
const DEFAULT_ROW_HEIGHT = 21;

const config = {
  defaultCellSize: 10,
  paddingCellSize: 10,
};

type Region = {
  colStart: number;
  colEnd?: number;
  rowStart: number;
  rowEnd?: number;
};

type LayoutRegion = Region & {
  // -> TODO: RegionDef?
  name: string;
  padX?: number;
  padY?: number;
  colWidth: number;
  rowHeight: number;
};

// TODO: validate layout region defs
const regions: Record<string, LayoutRegion> = {
  sidebar: {
    name: "sidebar",
    padX: 10,
    padY: 10,
    colStart: colAToN("A"),
    colEnd: colAToN("R"),
    colWidth: 10,
    rowStart: 1,
    rowHeight: DEFAULT_ROW_HEIGHT,
  },
} satisfies Record<string, LayoutRegion>;

const getRegionRange = (sheet: Sheet, { rowStart, rowEnd, colStart, colEnd }: Region) => {
  
  const rangeA1 = makeA1([colStart, rowStart], [colEnd, rowEnd])
  return sheet.getRange(rangeA1)
}

type GridSizeTuple = [
  start: number,
  span: number,
  size: number,
]

const applyDashboardLayout = () => {
  const rootSheet = getRootSheet();
  const coverSheet = getCoverSheet();

  for (const regionName in regions) {
    const region = regions[regionName];

    const range = getRegionRange(coverSheet, region);
  }
};

const getRangeSizeTuples = ({rowStart, rowEnd, rowHeight, colStart, colEnd, colWidth, padX, padY, name}: LayoutRegion) => {
  const colDefs: GridSizeTuple[] = []
  const rowDefs: GridSizeTuple[] = []
  const [colStartI, colEndI] = [colAToN(colStart), maybeColAToIndex(colEnd)]
  const colSpan = colEndI !== undefined ? colEnd - colStart 

  if (padX) {
    colDefs.push([colStartI, colStartI + 1])
    colDefs.
    if (colEndI)
  }
}

const checkRangeCollision = () => {

}

const collectGridSizing = {

}
