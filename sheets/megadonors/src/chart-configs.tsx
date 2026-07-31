import { ChartOptions, ChartType } from "./components/Chart";
import { theme } from "./theme";
import { assertUnreachable, getNamedSheet, makeA1 } from "./utils";

/**
 * TODO: Biome stuff
 * - turn off requiring reason for suppresions if possible
 * - turn of type-only import strictness
 */

export enum ChartSourceFormat {
  Single,
  Stacked,
}

type ChartSourceDefBase = {
  sheetName: string;
  colStart: string;
  colEnd: string;
  rowStart: number;
  takeRows?: number;
};

type StackedChartSourceDef = ChartSourceDefBase & {
  format: ChartSourceFormat.Stacked;
  blockSize: number;
  lookbehindRowCount?: number;
  lookaheadRowCount?: number;
};

type SingleChartSourceDef = ChartSourceDefBase & {
  format: ChartSourceFormat.Single;
  blockSize?: never;
};

export type ChartSourceDef = StackedChartSourceDef | SingleChartSourceDef;

// TODO: settle on a format that can scoop these directly off a source sheet?
export const chartSources = {
  top40Series: {
    sheetName: "Chart Sources",
    format: ChartSourceFormat.Stacked,
    colStart: "Q",
    colEnd: "T",
    rowStart: 2,
    blockSize: 100,
    takeRows: 40,
  },
  top100AggSeries: {
    sheetName: "Chart Sources",
    format: ChartSourceFormat.Stacked,
    colStart: "V",
    colEnd: "Y",
    rowStart: 2,
    blockSize: 1,
    lookaheadRowCount: 1,
  },
  allCyclesAgg: {
    sheetName: "Chart Sources",
    format: ChartSourceFormat.Single,
    colStart: "A",
    colEnd: "D",
    rowStart: 2,
  },
} as const satisfies Record<string, ChartSourceDef>;

// TODO: dedupe chart opts, ergo wrapper, themed defaults, etc
export const top40ChartOpts: ChartOptions<ChartType.Bar> = {
  useFirstColumnAsDomain: true,
  title: "Top 40 Individual Megadonors",
  isStacked: true,
  colors: theme.colors.chartData,
  backgroundColor: theme.colors.chartBg,
  titleTextStyle: {
    color: theme.colors.textPrimary,
    fontSize: theme.sizes.chartTitle,
    bold: false,
  },
  legend: { position: "none" },
  hAxis: {
    title: "Amount",
    format: "currency",
    textStyle: { fontSize: 10, color: theme.colors.textPrimary },
    titleTextStyle: { fontSize: 10, color: theme.colors.textPrimaryMuted },
    gridlines: { color: theme.colors.gridlines },
    viewWindow: { min: 0, max: 300_000_000 },
  },
  vAxis: {
    showTextEvery: 1,
    textStyle: { fontSize: 10, color: theme.colors.textPrimary },
  },
};

export const top100AggChartOpts: ChartOptions<ChartType.Column> = {
  useFirstColumnAsDomain: true,
  title: "Combined Total from Top 100 Megadonors",
  isStacked: true,
  colors: theme.colors.chartData,
  backgroundColor: theme.colors.chartBg,
  titleTextStyle: {
    color: theme.colors.textPrimary,
    fontSize: 13,
    bold: false,
  },
  legend: { position: "none" },
  bar: { groupWidth: "92%" },
  vAxis: {
    title: "Amount",
    format: "currency",
    textStyle: { fontSize: 10, color: theme.colors.textPrimary },
    titleTextStyle: { fontSize: 10, color: theme.colors.textPrimaryMuted },
    gridlines: { color: theme.colors.gridlines },
    viewWindow: { min: 0, max: 2_500_000_000 },
  },
  hAxis: {
    textStyle: { fontSize: 9, color: theme.colors.textPrimary },
  },
};

export const allCyclesAggChartOpts: ChartOptions<ChartType.Bar> = {
  useFirstColumnAsDomain: true,
  isStacked: true,
  colors: theme.colors.chartData,
  backgroundColor: theme.colors.chartBg,
  legend: { position: "none" },
  vAxis: {
    showTextEvery: 1,
    textStyle: { fontSize: 10, color: theme.colors.textPrimary },
    titleTextStyle: { fontSize: 10, color: theme.colors.textPrimaryMuted },
  },
  hAxis: {
    title: "Amount",
    format: "currency",
    gridlines: { color: theme.colors.gridlines },
  },
};

export const getChartSourceRanges = (
  source: ChartSourceDef,
  blockIndex = 0,
) => {
  const sourceSheet = getNamedSheet(source.sheetName);

  let dataRowStart: number;
  let dataRowEnd: number | undefined;

  const { colStart, colEnd, rowStart, takeRows, format } = source;

  switch (format) {
    case ChartSourceFormat.Single: {
      dataRowStart = rowStart + 1;
      dataRowEnd = takeRows ? dataRowStart + takeRows - 1 : undefined;
      break;
    }
    case ChartSourceFormat.Stacked: {
      const { blockSize, lookaheadRowCount, lookbehindRowCount } = source;

      const baseRowCount = takeRows ? takeRows : blockSize;

      dataRowStart = rowStart + 1 + blockIndex * blockSize;
      dataRowEnd = dataRowStart + baseRowCount - 1;

      if (lookbehindRowCount && blockIndex > 0)
        dataRowStart -= lookbehindRowCount;
      if (lookaheadRowCount) dataRowEnd += lookaheadRowCount;
      break;
    }
    default:
      throw assertUnreachable(source);
  }

  const headerRangeA1 = makeA1([colStart, rowStart], [colEnd, rowStart]);
  const dataRangeA1 = makeA1([colStart, dataRowStart], [colEnd, dataRowEnd]);

  return {
    headerRange: sourceSheet.getRange(headerRangeA1),
    dataRange: sourceSheet.getRange(dataRangeA1),
  };
};
