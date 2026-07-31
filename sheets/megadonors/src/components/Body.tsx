import {
  allCyclesAggChartOpts,
  chartSources,
  getChartSourceRanges,
  top40ChartOpts,
  top100AggChartOpts,
} from "@/chart-configs";
import { pxToRowSpan } from "@/layout";
import { ComponentFn, RenderFn } from "@/render-context";
import { theme } from "@/theme";
import { getColValuesFromRange, getNamedSheet } from "@/utils";
import { Chart, ChartType } from "./Chart";
import { HStack, LayoutRegion, Region, VStack } from "./Region";
import { Text } from "./Text";

export const Body = (): RenderFn => {
  const cycleYears = getColValuesFromRange<number>(
    getNamedSheet("Metadata").getRange("B2:B9"),
    1,
  );

  return (
    <LayoutRegion regionslug={"content"} gutter={6}>
      {/* Page Header */}
      <VStack>
        <Text
          styles={{ fontSize: 20, bold: true }}
          value="Top Individual Federal Election Contributors"
        />
        <Text
          styles={{ color: theme.colors.textPrimaryMuted }}
          value="OpenSecrets top individual federal contributors, grouped by party-coded recipient buckets."
        />
        {/* TODO: dollar-value toggle formula */}
      </VStack>

      <HStack>
        <VStack gutter={8}>
          {cycleYears.map((cycleYear, i) => (
            <CycleChartBlock cycleYear={cycleYear} cycleIndex={i} />
          ))}
        </VStack>

        <AllCyclesAggChartBlock />
      </HStack>
    </LayoutRegion>
  );
};

type ChartHeaderProps = {
  children: string;
};

const ChartHeader: ComponentFn<ChartHeaderProps> = ({
  children,
}: ChartHeaderProps) =>
  Text({ value: children, styles: { fontSize: 16, bold: true } });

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

  return (
    <VStack slug={slug} debug={debug}>
      <ChartHeader>{`${cycleYear} Cycle`}</ChartHeader>
      <HStack>
        {/* TODO: discover ergonomic pattern for props needing renderContext calculation */}
        {(context) =>
          Chart({
            type: ChartType.Bar,
            colSpan: 6,
            rowSpan: pxToRowSpan(620, context.renderPointer.getRow()),
            chartOpts: top40ChartOpts,
            ...top40SourceRanges,
          })(context)
        }

        {(context) =>
          Chart({
            type: ChartType.Column,
            colSpan: 5,
            rowSpan: pxToRowSpan(620, context.renderPointer.getRow()),
            chartOpts: top100AggChartOpts,
            ...top100AggSourceRanges,
          })(context)
        }
      </HStack>
    </VStack>
  );
};

type AllCyclesAggChartBlockProps = {
  slug?: string;
  debug?: boolean;
};

export const AllCyclesAggChartBlock: ComponentFn<
  AllCyclesAggChartBlockProps
> = ({ slug, debug }) => {
  const sourceRanges = getChartSourceRanges(chartSources.allCyclesAgg);

  return (
    <HStack slug={slug} debug={debug}>
      <ChartHeader>
        All Cycles (2010-2024) Aggregate, By Contributor (2024 Dollars)
      </ChartHeader>
      {(context) =>
        Chart({
          type: ChartType.Bar,
          colSpan: 9,
          rowSpan: pxToRowSpan(5100, context.renderPointer.getRow()),
          chartOpts: allCyclesAggChartOpts,
          ...sourceRanges,
        })(context)
      }
    </HStack>
  );
};
