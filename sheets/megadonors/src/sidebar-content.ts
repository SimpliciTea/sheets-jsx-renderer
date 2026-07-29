import { AllCyclesAggChartBlock, CycleChartBlock } from "./charts2";
import { getLayoutRegionRange } from "./layout";
import type { RangeStyles } from "./primitives";
import {
  HStack,
  LayoutRegion,
  Link,
  Region,
  Root,
  Text,
  VStack,
} from "./primitives";
import type { ComponentFn, RenderFn } from "./render-context";
import { theme } from "./theme";
import {
  getColValuesFromRange,
  getCoverSheet,
  getNamedSheet,
  getRootSheet,
  wipeRange,
} from "./utils";

/**
 * TODO:
 * - ergonomic setup for writing metadata somewhere?
 */

export const renderSidebarContent = () => {
  const coverSheet = getCoverSheet();

  // TODO: can we/ought we incorporate this into Root?
  const layoutRegionRange = getLayoutRegionRange(coverSheet, "sidebar");
  wipeRange(layoutRegionRange);

  Root([
    HStack({
      slug: "PAGE",
      debug: true,
      children: [
        LayoutRegion({
          regionSlug: "sidebar",
          gutter: 4,
          children: [
            SidebarSection({
              title: "Settings",
              children: [
                HStack({
                  gutter: 4,
                  children: [
                    Text({ value: "Scale", styles: { fontWeight: "bold" } }),
                    Dropdown({
                      options: ["Shared", "Individual"] as const,
                      defaultValue: "Shared",
                      rangeName: "settings__scale_mode",
                      colCount: 8,
                    }),
                  ],
                }),
                HStack({
                  gutter: 1,
                  children: [
                    Text({
                      value: "Dollar Mode",
                      styles: { fontWeight: "bold" },
                    }),
                    Dropdown({
                      options: ["Nominal", "2024 Dollars"] as const,
                      defaultValue: "2024 Dollars",
                      rangeName: "settings__dollar_mode",
                      colCount: 8,
                    }),
                  ],
                }),
              ],
            }),

            SidebarSection({
              title: "Legend",
              children: [
                LegendEntry({
                  label: "To Democrats",
                  color: theme.colors.parties.dem,
                }),
                LegendEntry({
                  label: "To Republicans",
                  color: theme.colors.parties.rep,
                }),
                LegendEntry({
                  label: "Non-Coded",
                  color: theme.colors.parties.nonCoded,
                }),
              ],
            }),

            SidebarSection({
              title: "Method Notes",
              gutter: 1,
              children: [
                Paragraph({
                  value:
                    "Scale: Shared uses the same axis range across cycles. Individual lets each cycle use its own range.",
                }),
                Paragraph({
                  value:
                    "Non-Coded = Total Contributions − To Democrats − To Republicans.",
                }),
                Paragraph({
                  value: "It does not mean politically neutral.",
                }),
              ],
            }),

            // TODO: inflation number sources
            SidebarSection({
              title: "Sources",
              children: [
                Text({ value: "Contributions Data:" }),
                HStack({
                  children: [
                    ...[2024, 2022, 2020, 2018].map((year) =>
                      Link({
                        label: year,
                        href: makeCycleUrl(year),
                        colCount: 4,
                        styles: { hAlign: "center" },
                      }),
                    ),
                  ],
                }),
                HStack({
                  children: [
                    ...[2016, 2014, 2012, 2010].map((year) =>
                      Link({
                        label: year,
                        href: makeCycleUrl(year),
                        colCount: 4,
                        styles: { hAlign: "center" },
                      }),
                    ),
                  ],
                }),
              ],
            }),
          ],
        }),
        DashboardContent(),
      ],
    }),
  ]);
};

type SidebarSectionProps = {
  title: string;
  gutter?: number;
  slug?: string;
  children: RenderFn[];
};

const SidebarSection: ComponentFn<SidebarSectionProps> = (props) =>
  Region({
    slug: `sidebar-section-${props.slug ?? "anon"}`,
    children: [
      SectionHeader({ text: props.title }),
      Region({
        slug: `sidebar-section-${props.slug}__content`,
        gutter: props.gutter,
        children: props.children,
      }),
    ],
  });

type SectionHeaderProps = {
  text: string;
};

const SectionHeader: ComponentFn<SectionHeaderProps> = (props) =>
  Text({
    value: props.text,
    styles: { fontWeight: "bold", color: theme.colors.sidebarHeader },
  });

type LegendRowProps = {
  label: string;
  color: string;
};

const LegendEntry = ({ label, color }: LegendRowProps) =>
  Text({ value: `■ ${label}`, colCount: 10, styles: { color } });

type ParagraphProps = {
  value: string;
  styles?: Omit<RangeStyles, "wrap">;
  colCount?: number;
};

const Paragraph: ComponentFn<ParagraphProps> = (props) =>
  Text({ ...props, styles: { ...props.styles, wrap: true } });

const makeCycleUrl = (year: number) =>
  `https://www.opensecrets.org/elections-overview/biggest-donors?cycle=${year}`;

type DropdownProps<T extends readonly string[] = []> = {
  defaultValue: T[number];
  options: T;
  colCount?: number;
  rangeName?: string; // TODO: extract to generic home for component ranges?
};

/**
 * TODO:
 * - derive options/default value from named sheet range?
 * - set options as named sheet range?
 * - background color theming
 */

type DropdownComponentFn = <T extends readonly string[]>(
  props: DropdownProps<T>,
) => RenderFn;

export const Dropdown: DropdownComponentFn =
  ({ defaultValue, options, rangeName, ...rest }) =>
  (context) => {
    const textRenderFn = Text({ value: defaultValue, ...rest });

    // TODO: do these become duplicates in sheets object model on subsequent runs? or fall off after AS invocation?
    const validationRule = SpreadsheetApp.newDataValidation()
      .requireValueInList([...options], true)
      .setAllowInvalid(false)
      .build();

    /**
     * TODO:
     *
     * Thinking this technically works 'cause the parent hasn't advanced the render yet,
     * but it's a touch decoupled and relies on implicit knowledge to stay correct...
     *
     * - should primitives also (or only) return their range after render?
     * - could a promise wrapper for .thenable be ergonomic?
     */
    const renderResult = textRenderFn(context);
    context.renderPointer.setDataValidation(validationRule);

    /**
     * for Named Ranges:
     * - lift up to somewhere generic? feels too specific here.
     * - Also need to manage duplicates.
     * - Also probably want to clear existing before building dash? .....although that's risky... mayb domain-slug-prefix for app-owned?
     * - can only read value from cell 1 - should we just use the render pointer?
     */
    if (rangeName) {
      getRootSheet().setNamedRange(rangeName, context.renderPointer);
    }

    return renderResult;
  };

// TODO: chart titles need formulas to adjust with the dollar mode setting
const DashboardContent = (): RenderFn => {
  const cycleYears = getColValuesFromRange<number>(
    getNamedSheet("Metadata").getRange("B2:B9"),
    1,
  );

  return LayoutRegion({
    regionSlug: "content",
    gutter: 6,
    debug: true,
    children: [
      /** Page Header */
      VStack({
        debug: true,
        children: [
          Text({
            value: "Top Individual Federal Election Contributors",
            styles: { fontSize: 20, fontWeight: "bold" },
          }),
          Text({
            value:
              "OpenSecrets top individual federal contributors, grouped by party-coded recipient buckets.", // TODO: dollar-value toggle formula
            styles: { color: theme.colors.textPrimaryMuted },
          }),
        ],
      }),

      /** Charts columns */
      HStack({
        debug: true,
        children: [
          /** Cycle Charts Column */
          VStack({
            debug: true,
            gutter: 8,
            children: [
              /** Cycle Chart Blocks */
              ...cycleYears.map((cycleYear, i) =>
                CycleChartBlock({ cycleYear, cycleIndex: i }),
              ),
            ],
          }),

          /** All Cycles Aggregate chart column */
          AllCyclesAggChartBlock({ debug: true }),
        ],
      }),
    ],
  });
};
