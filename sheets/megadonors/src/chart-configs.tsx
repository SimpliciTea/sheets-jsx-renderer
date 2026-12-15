import { ChartOptions, ChartType } from "./components/Chart";
import { theme } from "./theme";

/**
 * TODO: Biome stuff
 * - turn off requiring reason for suppresions if possible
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
    colStart: "R",
    colEnd: "U",
    rowStart: 2,
    blockSize: 100,
    takeRows: 40,
  },
  top100AggSeries: {
    sheetName: "Chart Sources",
    format: ChartSourceFormat.Stacked,
    colStart: "W",
    colEnd: "Z",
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

const top40WindowMax = 450_000_000;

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
    textStyle: { fontSize: 10, color: theme.colors.textPrimary },
    titleTextStyle: { fontSize: 10, color: theme.colors.textPrimaryMuted },
    gridlines: { color: theme.colors.gridlines },
    viewWindow: { min: 0, max: top40WindowMax },
    ticks: [
      { v: 0, f: "$0" },
      { v: 100_000_000, f: "$100m" },
      { v: 200_000_000, f: "$200m" },
      { v: 300_000_000, f: "$300m" },
    ],
  },
  vAxis: {
    showTextEvery: 1,
    textStyle: { fontSize: 10, color: theme.colors.textPrimary },
  },
};

const top100WindowMax = 2_700_000_000;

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
    format: "short",
    textStyle: { fontSize: 10, color: theme.colors.textPrimary },
    titleTextStyle: { fontSize: 10, color: theme.colors.textPrimaryMuted },
    gridlines: { color: theme.colors.gridlines },
    viewWindow: { min: 0, max: top100WindowMax },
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
    format: "short",
    gridlines: { color: theme.colors.gridlines },
  },
};
