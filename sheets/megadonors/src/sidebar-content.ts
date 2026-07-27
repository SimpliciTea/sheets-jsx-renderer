import { getLayoutRegionRange } from "./layout";
import type { RangeStyles } from "./primitives";
import { Link, Region, Root, Text } from "./primitives";
import type { ComponentFn, RenderFn } from "./render-context";
import { theme } from "./theme";
import { getCoverSheet, wipeRange } from "./utils";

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
                  children: [
                    Text({ value: "Scale", styles: { fontWeight: "bold" } }),
                  ],
                }),
                Region({
                  orientation: "row",
                  children: [
                    Text({
                      value: "Dollar Mode",
                      styles: { fontWeight: "bold" },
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
