import type { ColA } from "./types";
import {
  colAToN,
  getCoverSheet,
  getRootSheet,
  makeA1,
  maybeColAToIndex,
} from "./utils";

/**
 * Notes/thoughts:
 * - dynamic max col no. based on fixed range width and 10mil cell count? (worksheet-wide :S)
 */

const DEFAULT_COL_WIDTH = 100;
const DEFAULT_ROW_HEIGHT = 21;

type LayoutGridSpan = {
  start: number;
  cellSize: number;
  end?: number;
  pad?: number;
};

type LayoutRegion = {
  // -> TODO: RegionDef?
  name: string;
  cols: LayoutGridSpan;
  rows: LayoutGridSpan;
};

// TODO: validate layout region defs
const regions: Record<string, LayoutRegion> = {
  sidebar: {
    name: "sidebar",
    cols: { start: colAToN("A"), end: colAToN("R"), cellSize: 20, pad: 10 },
    rows: { start: 1, cellSize: DEFAULT_ROW_HEIGHT, pad: 10 },
  },
  content: {
    name: "content",
    cols: { start: colAToN("S"), pad: 10, cellSize: DEFAULT_COL_WIDTH },
    rows: { start: 1, cellSize: DEFAULT_ROW_HEIGHT, pad: 10 },
  },
} satisfies Record<string, LayoutRegion>;

// TODO: diff existing layout dims
const applyDashboardLayout = () => {
  const { colTuples, rowTuples } = parseLayoutTuples();
  applyLayoutTuples(colTuples, rowTuples);
};

const parseLayoutTuples = () => {
  const colTuples: GridSpanTuple[] = [];
  const rowTuples: GridSpanTuple[] = [];

  for (const region of Object.values(regions)) {
    colTuples.concat(parseGridSpanTuples(region.cols));
    rowTuples.concat(parseGridSpanTuples(region.rows));
  }

  const conflicts = [colTuples, rowTuples].flatMap(
    sortAndValidateLayoutTupleSet,
  );

  if (conflicts.length) {
    console.log({ conflicts });
    throw new Error(`LayoutRegion configurations conflicts detected`);
  }

  return { colTuples, rowTuples };
};

// 0 span === unbounded
type GridSpanTuple = [
  start: number,
  span: number,
  cellSize: number,
  tag?: string,
];

const parseGridSpanTuples = (
  { start, end, cellSize, pad }: LayoutGridSpan,
  tag?: string,
) => {
  const tuples: GridSpanTuple[] = [];
  const span = end === undefined ? 0 : end - start;

  if (pad) {
    tuples.push([start, 1, pad]);

    if (span) {
      tuples.push([start + 1, span - 2, cellSize]);
      tuples.push([start + span, 1, pad]);
    } else {
      tuples.push([start + 1, 0, cellSize]);
    }
  } else {
    tuples.push([start, span, cellSize]);
  }

  return tuples.map((tuple) => {
    tuple[3] = tag;
    return tuple;
  });
};

// TODO: Only final tuple in range may be unbounded?
const sortAndValidateLayoutTupleSet = (tupleSet: GridSpanTuple[]) => {
  const conflicts: [GridSpanTuple, GridSpanTuple][] = [];

  tupleSet.sort(([aStart], [bStart]) => aStart - bStart);

  for (const [i, tuple] of tupleSet.entries()) {
    const [start, span, cellSize] = tuple;
    const end = span ? start + span - 1 : undefined;

    for (const nextTuple of tupleSet.slice(i + 1)) {
      const [nextStart, _, nextCellSize] = nextTuple;

      if (end && end < nextStart) break;

      if (cellSize !== nextCellSize) {
        conflicts.push([tuple, nextTuple]);
      }
    }
  }

  return conflicts;
};

const applyLayoutTuples = (
  colTuples: GridSpanTuple[],
  rowTuples: GridSpanTuple[],
) => {
  const coverSheet = getCoverSheet();

  for (const [start, span, cellSize] of colTuples) {
    coverSheet.setColumnWidths();
  }
};
