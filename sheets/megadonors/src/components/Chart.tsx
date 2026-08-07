import { ChartSourceDef, ChartSourceFormat } from "@/chart-configs";
import { getColSpanWidthPx, getRowSpanHeightPx } from "@/layout-config";
import { RenderContext, RenderNode } from "@/render-context";
import {
  assertUnreachable,
  getCoverSheet,
  getNamedSheet,
  makeA1,
} from "@/utils";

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
  ticks?: { v: number; f: string }[];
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
  theme?: "maximized";
};

type ColumnChartOptions = CommonBarAndColumnChartOptions & {
  hAxis?: DiscreteAxisOptions;
  hAxes?: never;
  vAxis?: ContinuousAxisOptions;
  vAxes?: ContinuousAxisOptions[];
};

export enum ChartType {
  Bar,
  Column,
}

type ChartOptionsByType = {
  [ChartType.Bar]: BarChartOptions;
  [ChartType.Column]: ColumnChartOptions;
};

export type ChartOptions<T extends ChartType> = ChartOptionsByType[T];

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

export const Chart = <T extends ChartType>(
  props: ChartProps<T>,
  ctx: RenderContext,
): RenderNode => {
  const dims = getChartDims(ctx, props.colSpan, props.rowSpan);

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

  ctx.sheet.insertChart(chart.build());

  // TODO: cell should be able to render null value no?
  return (
    <cell colCount={props.colSpan} rowCount={props.rowSpan}>
      {""}
    </cell>
  );
};

// TODO: explore getDataRegion() family of functions for chart source blocks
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
