import {
  assertUnreachable,
  colAToN,
  getColFromRange,
  getCoverSheet,
  getNamedRange,
  getNamedSheet,
  makeA1,
} from "./utils";

/**
 * TODO:
 * - add back metadata data-sheet range writer
 * - thinking cycle headers might want full clear() call and need styling?
 * - refine chart dollars
 * - give big chart less space, top40 chart more width/height so labels can breath
 * - remove the weird header underlines for cycle headers and All Cycles header?
 * - refine sidebar notes?
 * - cleanup obsidian functions + expressions, clean up any old Sheets named fns
 * - reintroduce metadata to this sheet
 * - define a canonical chart def object and chart builder
 * - more todooooooooooos
 */

const layout = {
  top40Charts: {
    width: 520,
    height: 620,
    colStart: "T",
  },
  top100AggCharts: {
    width: 420,
    height: 620,
    colStart: "Z",
  },
  cycleSeries: {
    rowStart: 5,
    colStart: "T",
    cycleRowSpan: 30,
    cycleRowGutter: 2,
  },
} as const;

// TODO: proper theme with n100 step variants
const colors = {
  blue: "#3b82f6",
  red: "#ef4444",
  gold: "#f59e0b",
  white: "#fff",
  offWhite: "#f8fafc",
  ghostGrey: "#e5e7eb",
  lightGrey: "#cbd5e1",
  grey: "#6b7280",
  black: "#111827",
} as const;

const theme = {
  colors: {
    textPrimary: colors.black,
    textMuted: colors.grey,
    chartData: [colors.blue, colors.red, colors.gold],
    chartBg: colors.white,
    pageBg: colors.offWhite,
    separator: colors.lightGrey,
    gridlines: colors.ghostGrey,
  },

  sizes: {
    chartTitle: 13,
  },
} as const;

enum ChartSourceFormat {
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

type ChartSourceDef = StackedChartSourceDef | SingleChartSourceDef;

const chartSources = {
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
} as const satisfies Record<string, ChartSourceDef>;

// biome-ignore lint/correctness/noUnusedVariables: entrypoint
const main = () => {
  const cycles = getCyclesFromMetadata();

  // build new charts
  const [top40Charts, top100AggCharts] = buildCycleChartSeries(cycles);

  // find and discard any previous cycle charts
  removePreviousCycleCharts();

  // place new charts
  renderCycleChartSeries(cycles, top40Charts, top100AggCharts);
};

// TODO JL: sort better, own write order best (need to add back metadata sheet writes to this fn)
const getCyclesFromMetadata = () => {
  const dataSheetNames = getColFromRange<string>(
    getNamedRange("DataSheetNames"),
    1,
  );
  return dataSheetNames.map((name) => name.slice(-4)).reverse();
};

const renderCycleChartSeries = (
  cycles: string[],
  top40Charts: EmbeddedChartBuilder[],
  top100AggCharts: EmbeddedChartBuilder[],
) => {
  const coverSheet = getCoverSheet();

  const cycleColIncrement =
    layout.cycleSeries.cycleRowSpan + layout.cycleSeries.cycleRowGutter + 1;
  const top40ColIndex = colAToN(layout.top40Charts.colStart);
  const aggColIndex = colAToN(layout.top100AggCharts.colStart);

  for (const [i, cycle] of cycles.entries()) {
    const headerRow = layout.cycleSeries.rowStart + cycleColIncrement * i;
    const chartRow = headerRow + 1;

    const top40Chart = top40Charts[i];
    const aggChart = top100AggCharts[i];

    // write header row
    const headerCellA1 = makeA1([layout.cycleSeries.colStart, headerRow]);
    coverSheet.getRange(headerCellA1).setValue(`${cycle} Cycle`);

    // position charts
    top40Chart.setPosition(chartRow, top40ColIndex, 0, 0);
    aggChart.setPosition(chartRow, aggColIndex, 0, 0);

    // place charts
    coverSheet.insertChart(top40Chart.build());
    coverSheet.insertChart(aggChart.build());
  }
};

const removePreviousCycleCharts = () => {
  const coverSheet = getCoverSheet();
  const existingCharts = coverSheet.getCharts();

  // TODO: update after first run to current chart titles
  // get existing cycle charts
  const cycleCharts = existingCharts.filter((chart) => {
    const title = chart.getOptions().get("title");
    return [
      "Top 40 Individual Megadonors",
      "Totals from Top 100 Individuals",
    ].includes(title);
  });

  // clear existing cycle charts
  for (const chart of cycleCharts) {
    coverSheet.removeChart(chart);
  }

  // scan from start position to clear cycle header rows
  const rangeA1 = makeA1(
    [layout.cycleSeries.colStart, layout.cycleSeries.rowStart],
    [layout.cycleSeries.colStart],
  );
  const range = coverSheet.getRange(rangeA1);
  range.clearContent();
};

const buildCycleChartSeries = (
  cycles: string[],
): [EmbeddedChartBuilder[], EmbeddedChartBuilder[]] => {
  const top40Charts = cycles.map((_, i) => makeTop40Chart(i));
  const top100AggCharts = cycles.map((_, i) => makeTop100AggChart(i));

  return [top40Charts, top100AggCharts];
};

const TOP_40_CHART_TITLE = "Top 40 Individual Megadonors";

const makeTop40Chart = (cycleIndex: number) => {
  const sourceDef = chartSources.top40Series;
  const coverSheet = getCoverSheet();

  const { headerRange, dataRange } = getChartSourceRanges(
    sourceDef,
    cycleIndex,
  );

  // TODO: explore purpose-built (therefor typed) .setOption alternatives
  return (
    coverSheet
      .newChart()
      .setChartType(Charts.ChartType.BAR)
      .setMergeStrategy(Charts.ChartMergeStrategy.MERGE_ROWS)
      .addRange(headerRange)
      .addRange(dataRange)
      .setNumHeaders(1)
      .setOption("useFirstColumnAsDomain", true)
      .setOption("title", TOP_40_CHART_TITLE)
      .setOption("isStacked", true)
      .setOption("colors", theme.colors.chartData)
      .setOption("backgroundColor", theme.colors.chartBg)
      .setOption("titleTextStyle", {
        color: theme.colors.textPrimary,
        fontSize: theme.sizes.chartTitle,
        bold: false,
      })
      .setOption("legend", { position: "none" })
      // TODO: Axis Builders (find proper type def?), proper view window clamping logic
      .setOption("hAxis", {
        title: "Amount",
        format: "short",
        textStyle: { fontSize: 10, color: theme.colors.textPrimary },
        titleTextStyle: { fontSize: 10, color: theme.colors.textMuted },
        gridlines: { color: theme.colors.gridlines },
        viewWindow: { min: 0, max: 300_000_000 },
      })
      .setOption("vAxis", {
        showTextEvery: 1,
        textStyle: { fontSize: 10, color: theme.colors.textPrimary },
      })
      .setOption("width", layout.top40Charts.width)
      .setOption("height", layout.top40Charts.height)
  );
};

const TOP_100_AGG_CHART_TITLE =
  "Combined Total from Top 100 Megadonors" as const;

const makeTop100AggChart = (cycleIndex: number) => {
  const sourceDef = chartSources.top100AggSeries;
  const coverSheet = getCoverSheet();

  const { headerRange, dataRange } = getChartSourceRanges(
    sourceDef,
    cycleIndex,
  );

  return coverSheet
    .newChart()
    .setChartType(Charts.ChartType.COLUMN)
    .setMergeStrategy(Charts.ChartMergeStrategy.MERGE_ROWS)
    .addRange(headerRange)
    .addRange(dataRange)
    .setNumHeaders(1)
    .setOption("useFirstColumnAsDomain", true)
    .setOption("title", TOP_100_AGG_CHART_TITLE)
    .setOption("isStacked", true)
    .setOption("colors", theme.colors.chartData)
    .setOption("backgroundColor", theme.colors.chartBg)
    .setOption("titleTextStyle", {
      color: theme.colors.textPrimary,
      fontSize: 13,
      bold: false,
    })
    .setOption("legend", { position: "none" })
    .setOption("bar", { groupWidth: "92%" })
    .setOption("vAxis", {
      title: "Amount",
      format: "short",
      textStyle: { fontSize: 10, color: theme.colors.textPrimary },
      titleTextStyle: { fontSize: 10, color: theme.colors.textMuted },
      gridlines: { color: theme.colors.gridlines },
      viewWindow: { min: 0, max: 2_500_000_000 },
    })
    .setOption("hAxis", {
      textStyle: { fontSize: 9, color: theme.colors.textPrimary },
    })
    .setOption("width", layout.top100AggCharts.width)
    .setOption("height", layout.top100AggCharts.height);
};

// TODO: explore getDataRegion() family of functions for chart source blocks
const getChartSourceRanges = (source: ChartSourceDef, blockIndex = 0) => {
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
