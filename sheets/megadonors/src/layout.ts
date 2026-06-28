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
  colEnd: number;
  rowStart: number;
  rowEnd: number;
};

type LayoutRegion = {
  // -> TODO: RegionDef?
  padX?: number;
  padY?: number;
  colWidth: number;
  colStart: number;
  rowHeight: number;
  colEnd?: number;
  rowStart: number;
  rowEnd?: number;
};

const regions: Record<string, LayoutRegion> = {
  sidebar: {
    padX: 10,
    padY: 10,
    colStart: colIndex("A"),
    colEnd: colIndex("R"),
    colWidth: 10,
    rowStart: 0,
    rowHeight: DEFAULT_ROW_HEIGHT,
  },
} satisfies Record<string, LayoutRegion>;

const getRegionA1 = (region: LayoutRegion) => {};

const applyDashboardLayout = () => {
  const rootSheet = getRootSheet();
  const coverSheet = getCoverSheet();

  for (const regionName in regions) {
    const r = regions[regionName];

    const range = coverSheet.getRange(r.colStart, r.col);
  }
};
