import { Region, Text } from "./primitives";
import type { ComponentFn, RenderContext, RenderFn } from "./render-context";
import { theme } from "./theme";
import {
  assertUnreachable,
  getColSpanWidthPx,
  getCoverSheet,
  getNamedSheet,
  getRowSpanHeightPx,
  makeA1,
  pxToColSpan as pxToRowSpan,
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

/**
 * COMPONENTS
 */

type ChartHeaderProps = {
  value: string;
};

const ChartHeader: ComponentFn<ChartHeaderProps> = (props: ChartHeaderProps) =>
  Text({ value: props.value, styles: { fontSize: 16, fontWeight: "bold" } });

type ChartBlockProps = {
  cycleYear: number;
  cycleIndex: number;
};

export const ChartBlock: ComponentFn<ChartBlockProps> = ({
  cycleYear,
  cycleIndex,
}) => {
  const top40Sources = getChartSourceRanges(
    chartSources.top40Series,
    cycleIndex,
  );
  const top100AggSources = getChartSourceRanges(
    chartSources.top100AggSeries,
    cycleIndex,
  );

  return Region({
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
              ...top40Sources,
            })(context),
          (context) =>
            Chart({
              type: ChartType.Bar,
              colSpan: 5,
              rowSpan: pxToRowSpan(620, context.renderPointer.getRow()),
              chartOpts: top100AggChartOpts,
              ...top100AggSources,
            })(context),
        ],
      }),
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

type AxisTextPosition = "out" | "in" | "none";

type AxisViewWindow = { min?: number; max?: number };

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

type AxisOptions = {
  title?: string;
  textStyle?: ChartTextStyle;
  titleTextStyle?: ChartTextStyle;
  textPosition?: AxisTextPosition;
  gridlines?: GridlineOptions;
  minorGridlines?: GridlineOptions;
  logScale?: boolean;
  viewWindow?: AxisViewWindow;
  format?: AxisFormat;
  showTextEvery?: number;
};

type BarOptions = {
  groupWidth?: number | `${number}%`;
};

/**
 * Partial, building as needed; will have parts that are generic and should be factored out and shared
 * Full opts available at: https://developers.google.com/apps-script/chart-configuration-options#bar-config-options
 */
type BarChartOptions = {
  useFirstColumnAsDomain?: boolean;
  isStacked?: boolean;
  backgroundColor?: string;
  colors?: string[] | readonly string[]; // TODO: theme colors
  title?: string;
  titleTextStyle?: ChartTextStyle;
  legend?: LegendOptions;
  hAxis?: AxisOptions;
  vAxis?: AxisOptions;
  bar?: BarOptions;
};

type ChartOptions<T extends ChartType> = {
  [ChartType.Bar]: BarChartOptions;
}[T];

// biome-ignore-start lint/style/useLiteralEnumMembers: Inheriting values from AppsScript types
enum ChartType {
  Bar = Charts.ChartType.BAR,
}
// biome-ignore-end lint/style/useLiteralEnumMembers: end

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

const Chart =
  <T extends ChartType>(props: ChartProps<T>): RenderFn =>
  (context) => {
    const dims = getChartDims(context, props.colSpan, props.rowSpan);

    const chart = getCoverSheet()
      .newChart()
      .setChartType(Charts.ChartType.BAR)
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
    format: "short",
    textStyle: { fontSize: 10, color: theme.colors.textPrimary },
    titleTextStyle: {
      fontSize: 10,
      color: theme.colors.textPrimaryMuted,
    },
    gridlines: { color: theme.colors.gridlines },
    viewWindow: { min: 0, max: 300_000_000 },
  },
  vAxis: {
    showTextEvery: 1,
    textStyle: { fontSize: 10, color: theme.colors.textPrimary },
  },
};

const top100AggChartOpts: ChartOptions<ChartType.Bar> = {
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
    viewWindow: { min: 0, max: 2_500_000_000 },
  },
  hAxis: {
    textStyle: { fontSize: 9, color: theme.colors.textPrimary },
  },
};
