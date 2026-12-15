import {
  allCyclesAggChartOpts,
  chartSources,
  top40ChartOpts,
  top100AggChartOpts,
} from "@/chart-configs";
import { pxToRowSpan } from "@/layout-config";
import { ComponentFn } from "@/render-context";
import { theme } from "@/theme";
import { getColValuesFromRange, getNamedSheet } from "@/utils";
import { Chart, ChartType, getChartSourceRanges } from "./Chart";
import { HStack, LayoutRegion, VStack } from "./LayoutRegion";
import { Text } from "./Text";

type ContentProps = {
  latestYear: number;
};

export const Content: ComponentFn<ContentProps> = ({ latestYear }) => (
  <LayoutRegion regionSlug={"content"} gutter={3}>
    {/* Page Header */}
    <VStack>
      <Text styles={{ fontSize: 20, bold: true }}>
        Top Individual Federal Election Contributors
      </Text>
      {/* TODO: dollar-value toggle formula */}
      <Text styles={{ color: theme.colors.textPrimaryMuted }}>
        OpenSecrets top individual federal contributors, grouped by party-coded
        recipient buckets.
      </Text>
    </VStack>

    <Text styles={{ bold: true }}>NOTE: Click a chart to enable tooltips</Text>

    <HStack gutter={1}>
      <CycleChartSeries />
      <AllCyclesAggChartBlock latestYear={latestYear} />
    </HStack>
  </LayoutRegion>
);

// TODO: pull years from named range or data sheets directly
const CycleChartSeries: ComponentFn = () => {
  const cycleYears = getColValuesFromRange<number>(
    getNamedSheet("Metadata").getRange("B2:B10"),
    1,
  );

  return (
    <VStack gutter={6}>
      {cycleYears.map((cycleYear, i) => (
        <CycleChartBlock cycleYear={cycleYear} cycleIndex={i} />
      ))}
    </VStack>
  );
};

type ChartHeaderProps = {
  children: string;
};

const ChartHeader: ComponentFn<ChartHeaderProps> = ({
  children,
}: ChartHeaderProps) => (
  <Text styles={{ fontSize: 16, bold: true }}>{children}</Text>
);

type ChartBlockProps = {
  slug?: string;
  debug?: boolean;
  cycleYear: number;
  cycleIndex: number;
};

export const CycleChartBlock: ComponentFn<ChartBlockProps> = (
  { cycleYear, cycleIndex, slug, debug },
  ctx,
) => {
  const top40SourceRanges = getChartSourceRanges(
    chartSources.top40Series,
    cycleIndex,
  );
  const top100AggSourceRanges = getChartSourceRanges(
    chartSources.top100AggSeries,
    cycleIndex,
  );

  return (
    <VStack slug={slug} debug={debug}>
      <ChartHeader>{`${cycleYear} Cycle`}</ChartHeader>
      <HStack>
        <Chart
          type={ChartType.Bar}
          colSpan={6}
          rowSpan={pxToRowSpan(620, ctx)}
          chartOpts={top40ChartOpts}
          {...top40SourceRanges}
        />
        <Chart
          type={ChartType.Column}
          colSpan={5}
          rowSpan={pxToRowSpan(620, ctx)}
          chartOpts={top100AggChartOpts}
          {...top100AggSourceRanges}
        />
      </HStack>
    </VStack>
  );
};

type AllCyclesAggChartBlockProps = {
  latestYear: number;
  slug?: string;
  debug?: boolean;
};

export const AllCyclesAggChartBlock: ComponentFn<
  AllCyclesAggChartBlockProps
> = ({ latestYear, slug, debug }, ctx) => {
  const sourceRanges = getChartSourceRanges(chartSources.allCyclesAgg);

  const headerText = `All Cycles (2010-${latestYear}) Aggregate, By Contributor (${latestYear} Dollars)`;

  return (
    <VStack slug={slug} padX={1} debug={debug}>
      <ChartHeader>{headerText}</ChartHeader>

      <Chart
        type={ChartType.Bar}
        colSpan={13}
        rowSpan={pxToRowSpan(5100, ctx)}
        chartOpts={allCyclesAggChartOpts}
        {...sourceRanges}
      />
    </VStack>
  );
};
