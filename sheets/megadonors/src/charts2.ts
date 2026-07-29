import { getColSpanWidthPx, getRowSpanHeightPx, pxToRowSpan } from "./layout";
import { debugLog } from "./logging";
import { Region, Text } from "./primitives";
import type { ComponentFn, RenderContext, RenderFn } from "./render-context";
import { theme } from "./theme";
import {
  assertUnreachable,
  getCoverSheet,
  getNamedSheet,
  makeA1,
} from "./utils";

/**
 * TODO: Biome stuff
 * - turn off requiring reason for suppresions if possible
 * - turn of type-only import strictness
 */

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

// TODO: settle on a format that can scoop these directly off a source sheet?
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
  allCyclesAgg: {
    sheetName: "Chart Sources",
    format: ChartSourceFormat.Single,
    colStart: "A",
    colEnd: "D",
    rowStart: 2,
  },
} as const satisfies Record<string, ChartSourceDef>;

/**
 * COMPONENTS
 */

type ChartHeaderProps = {
  value: string;
};

const ChartHeader: ComponentFn<ChartHeaderProps> = (props: ChartHeaderProps) =>
  Text({ value: props.value, styles: { fontSize: 16, fontWeight: "bold" } });

type ChartBlockProps = {
  slug?: string;
  debug?: boolean;
  cycleYear: number;
  cycleIndex: number;
};

// TODO: Inspect and Fix values, e.g. Elon's 2024 row shows $200 mil should be $290 mil, etc.
export const CycleChartBlock: ComponentFn<ChartBlockProps> = ({
  cycleYear,
  cycleIndex,
  slug,
  debug,
}) => {
  const top40SourceRanges = getChartSourceRanges(
    chartSources.top40Series,
    cycleIndex,
  );
  const top100AggSourceRanges = getChartSourceRanges(
    chartSources.top100AggSeries,
    cycleIndex,
  );

  debugLog({ cycleYear });

  return Region({
    slug,
    debug,
    children: [
      ChartHeader({ value: `${cycleYear} Cycle` }),
      Region({
        orientation: "row",
        children: [
          // TODO: discover ergonomic pattern for props needing renderContext calculation
          (context) =>
            Chart({
              type: ChartType.Bar,
              colSpan: 6,
              rowSpan: pxToRowSpan(620, context.renderPointer.getRow()),
              chartOpts: top40ChartOpts,
              ...top40SourceRanges,
            })(context),
          (context) =>
            Chart({
              type: ChartType.Column,
              colSpan: 5,
              rowSpan: pxToRowSpan(620, context.renderPointer.getRow()),
              chartOpts: top100AggChartOpts,
              ...top100AggSourceRanges,
            })(context),
        ],
      }),
    ],
  });
};

type AllCyclesAggChartBlockProps = {
  slug?: string;
  debug?: boolean;
};

export const AllCyclesAggChartBlock: ComponentFn<
  AllCyclesAggChartBlockProps
> = ({ slug, debug }) => {
  const sourceRanges = getChartSourceRanges(chartSources.allCyclesAgg);

  return Region({
    slug,
    debug,
    children: [
      ChartHeader({
        value:
          "All Cycles (2010-2024) Aggregate, By Contributor (2024 Dollars)",
      }),
      (context) =>
        Chart({
          type: ChartType.Bar,
          colSpan: 9,
          rowSpan: pxToRowSpan(5100, context.renderPointer.getRow()),
          chartOpts: allCyclesAggChartOpts,
          ...sourceRanges,
        })(context),
    ],
  });
};

type ChartTextStyle = {
  color?: string; // TODO: theme colors?
  contName?: string; // TODO: constrain fonts?
  fontSize?: number;
  bold?: boolean;
  italic?: boolean;
};

type LegendPosition = "bottom" | "left" | "in" | "none" | "right" | "top";

type LegendOptions = {
  textStyle?: ChartTextStyle;
  position?: LegendPosition;
};

type AxisFormat =
  | "none"
  | "decimal"
  | "scientific"
  | "currency"
  | "percent"
  | "short"
  | "long"
  | (string & {});

type GridlineOptions = {
  color?: string;
  count?: number;
};

type CommonAxisOptions = {
  direction?: 1 | -1;
  textPosition?: "out" | "in" | "none";
  textStyle?: ChartTextStyle;
  title?: string;
  titleTextStyle?: ChartTextStyle;
};

// axis with continuous category, e.g. money axis in a spent-by-person chart
type ContinuousAxisOptions = CommonAxisOptions & {
  format?: AxisFormat;
  gridlines?: GridlineOptions;
  minorGridlines?: GridlineOptions;
  logScale?: boolean;
  minValue?: number;
  maxValue?: number;
  viewWindow?: {
    min?: number;
    max?: number;
  };
};

// axis with discrete categories, e.g. people axis in a spent-by-person chart
type DiscreteAxisOptions = CommonAxisOptions & {
  showTextEvery?: number;
  slantedText?: boolean;
  slantedTextAngle?: number;
};

type BarOptions = {
  groupWidth?: number | `${number}%`;
};

/**
 * Partial, building as needed; will have parts that are generic and should be factored out and shared
 * Full opts available at: https://developers.google.com/apps-script/chart-configuration-options#bar-config-options
 */
type CommonBarAndColumnChartOptions = {
  useFirstColumnAsDomain?: boolean;
  isStacked?: boolean;
  backgroundColor?: string;
  colors?: string[] | readonly string[]; // TODO: theme colors
  title?: string;
  titleTextStyle?: ChartTextStyle;
  legend?: LegendOptions;
  bar?: BarOptions;
};

type BarChartOptions = CommonBarAndColumnChartOptions & {
  hAxis?: ContinuousAxisOptions;
  hAxes?: ContinuousAxisOptions[];
  vAxis?: DiscreteAxisOptions;
  vAxes?: never;
};

type ColumnChartOptions = CommonBarAndColumnChartOptions & {
  hAxis?: DiscreteAxisOptions;
  hAxes?: never;
  vAxis?: ContinuousAxisOptions;
  vAxes?: ContinuousAxisOptions[];
};

enum ChartType {
  Bar,
  Column,
}

type ChartOptionsByType = {
  [ChartType.Bar]: BarChartOptions;
  [ChartType.Column]: ColumnChartOptions;
};

type ChartOptions<T extends ChartType> = ChartOptionsByType[T];

const toSheetsChartType = (chartType: ChartType) => {
  switch (chartType) {
    case ChartType.Bar:
      return Charts.ChartType.BAR;
    case ChartType.Column:
      return Charts.ChartType.COLUMN;
    default:
      throw assertUnreachable(chartType);
  }
};

type ChartProps<T extends ChartType> = {
  type: T;
  headerRange: Range;
  dataRange: Range;

  // TODO: can we pull this off a box or require that it renders within parent bounding box or something? ought we?
  colSpan: number;
  rowSpan: number;

  /** @default 1 */
  numHeaders?: number;

  /** @default Charts.ChartMergeStrategy.MERGE_COLUMNS */
  mergeStrategy?: GoogleAppsScript.Charts.ChartMergeStrategy;

  chartOpts: ChartOptions<T>;
};

const Chart =
  <T extends ChartType>(props: ChartProps<T>): RenderFn =>
  (context) => {
    const dims = getChartDims(context, props.colSpan, props.rowSpan);

    const chart = getCoverSheet()
      .newChart()
      .setChartType(toSheetsChartType(props.type))
      .setPosition(dims.anchorRow, dims.anchorCol, 0, 0)
      .setOption("width", dims.widthPx)
      .setOption("height", dims.heightPx)
      .addRange(props.headerRange)
      .addRange(props.dataRange)
      .setNumHeaders(props.numHeaders ?? 1)
      .setMergeStrategy(
        props.mergeStrategy ?? Charts.ChartMergeStrategy.MERGE_ROWS,
      );

    for (const [key, value] of Object.entries(props.chartOpts ?? {})) {
      chart.setOption(key, value);
    }

    context.sheet.insertChart(chart.build());

    // TODO: fix, return actual render space
    return { renderedColCount: props.colSpan, renderedRowCount: props.rowSpan };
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

const getChartDims = (
  context: RenderContext,
  colSpan: number,
  rowSpan: number,
) => {
  const anchorRow = context.renderPointer.getRow();
  const anchorCol = context.renderPointer.getColumn();

  const widthPx = getColSpanWidthPx(anchorCol, colSpan);
  const heightPx = getRowSpanHeightPx(anchorRow, rowSpan);

  return { anchorRow, anchorCol, widthPx, heightPx };
};

// TODO: dedupe chart opts, ergo wrapper, themed defaults, etc
const top40ChartOpts: ChartOptions<ChartType.Bar> = {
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

const top100AggChartOpts: ChartOptions<ChartType.Column> = {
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

const allCyclesAggChartOpts: ChartOptions<ChartType.Bar> = {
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
