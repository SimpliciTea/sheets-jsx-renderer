import { ChartBlock } from "./charts2";
import { getLayoutRegionRange } from "./layout";
import type { RangeStyles } from "./primitives";
import { Link, Region, Root, Text } from "./primitives";
import type { ComponentFn, RenderFn } from "./render-context";
import { theme } from "./theme";
import {
  getColFromRange,
  getCoverSheet,
  getNamedSheet,
  getRootSheet,
  wipeRange,
} from "./utils";

export const renderSidebarContent = () => {
  const coverSheet = getCoverSheet();

  // TODO: can we/ought we incorporate this into Root?
  const layoutRegionRange = getLayoutRegionRange(coverSheet, "sidebar");
  wipeRange(layoutRegionRange);

  Root([
    Region({
      orientation: "row",
      children: [
        Region({
          colSpan: layoutRegionRange.getNumColumns(),
          padX: 1,
          padY: 1,
          gutter: 4,
          children: [
            SidebarSection({
              title: "Settings",
              children: [
                Region({
                  orientation: "row",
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
                Region({
                  orientation: "row",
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
            SidebarSection({
              title: "Sources",
              children: [
                Text({ value: "Contributions Data:" }),
                Region({
                  orientation: "row",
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
                Region({
                  orientation: "row",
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
  Text({ value: `■ ${label}`, styles: { color } });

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

const DashboardContent = (): RenderFn => {
  // TODO: lift when fixing SidebarContent/component model hierarchy... or maybe Region should be compatible with a layout region slug?
  const coverSheet = getCoverSheet();

  const layoutRegionRange = getLayoutRegionRange(coverSheet, "sidebar");
  wipeRange(layoutRegionRange);

  return Region({
    slug: "content",
    colSpan: layoutRegionRange.getNumColumns(),
    rowSpan: layoutRegionRange.getNumRows(),
    gutter: 6,
    children: [
      /** Page Header */
      Region({
        children: [
          Text({
            value: "Top Individual Federal Election Contributors",
            styles: { fontSize: 20, fontWeight: "bold" },
          }),
          Text({
            value:
              "OpenSecrets top individual federal contributors, grouped by party-coded recipient buckets.",
            styles: { color: theme.colors.textPrimaryMuted },
          }),
        ],
      }),

      /** Charts columns */
      Region({
        orientation: "row",
        children: [
          /** Cycle Charts Column */
          Region({
            gutter: 8,
            children: [
              /** Cycle Chart Blocks */
              ...getColFromRange<number>(
                getNamedSheet("Metadata").getRange("B2:B"),
                1,
              ).map((cycleYear, i) => ChartBlock({ cycleYear, cycleIndex: i })),
            ],
          }),
        ],
      }),
    ],
  });
};
