import { ComponentFn, RenderFn } from "@/render-context";
import { theme } from "@/theme";
import { getIncrementingId } from "@/utils";
import { Dropdown } from "./Dropdown";
import { Link } from "./Link";
import { Paragraph } from "./Paragraph";
import { HStack, LayoutRegion, Region } from "./Region";
import { Text } from "./Text";

/**
 * TODO:
 * - ergonomic setup for writing metadata somewhere?
 */

export const Sidebar: ComponentFn = () =>
  LayoutRegion({
    regionSlug: "sidebar",
    gutter: 4,
    debug: true,
    children: [
      SidebarSection({
        title: "Settings",
        children: [
          HStack({
            gutter: 4,
            children: [
              Text({ value: "Scale", styles: { bold: true } }),
              Dropdown({
                options: ["Shared", "Individual"] as const,
                defaultValue: "Shared",
                rangeName: "settings__scale_mode",
                colCount: 8,
                styles: {},
              }),
            ],
          }),
          HStack({
            gutter: 1,
            children: [
              Text({
                value: "Dollar Mode",
                styles: { bold: true },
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
  });

type SidebarSectionProps = {
  title: string;
  gutter?: number;
  slug?: string;
  debug?: boolean;
  children: RenderFn[];
};

const SidebarSection: ComponentFn<SidebarSectionProps> = (props) =>
  Region({
    debug: props.debug,
    slug: `sidebar-section-${props.slug ?? getIncrementingId()}`,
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
    styles: { bold: true, color: theme.colors.sidebarHeader },
  });

type LegendRowProps = {
  label: string;
  color: string;
};

const LegendEntry = ({ label, color }: LegendRowProps) =>
  Text({ value: `■ ${label}`, colCount: 10, styles: { color } });

const makeCycleUrl = (year: number) =>
  `https://www.opensecrets.org/elections-overview/biggest-donors?cycle=${year}`;
