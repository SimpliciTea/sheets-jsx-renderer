import { ComponentFn, RenderChildren } from "@/render-context";
import { theme } from "@/theme";
import { getIncrementingId } from "@/utils";
import { Dropdown } from "./Dropdown";
import { HStack, LayoutRegion, VStack } from "./LayoutRegion";
import { Link } from "./Link";
import { Paragraph } from "./Paragraph";
import { Text } from "./Text";

/**
 * TODO:
 * - ergonomic setup for writing metadata somewhere?
 * - pull latest/coverage years from data sheets directly
 */

type SidebarProps = {
  latestYear: number;
};

export const Sidebar: ComponentFn<SidebarProps> = ({ latestYear }) => {
  const dollarModeDescription = `Dollar Mode: Toggles graphs between ${latestYear} Dollar (inflation-adjusted) and nominal dollars (non-adjusted)`;

  return (
    <LayoutRegion regionSlug="sidebar" gutter={3}>
      {/* Settings */}
      <SidebarSection title="Settings" slug="settings">
        {/* <HStack gutter={5}>
        <Text styles={{ bold: true }}>Scale</Text>
        <Dropdown
          options={["Shared", "Individual"] as const}
          styles={{ color: "white" }}
          initialValue="Shared"
          rangeName="settings__scale_mode"
          colCount={8}
        />
      </HStack> */}
        <HStack gutter={2}>
          <Text styles={{ bold: true }}>Dollar Mode</Text>
          <Dropdown
            options={["Nominal", `${latestYear} Dollars`] as const}
            styles={{ color: "white" }}
            initialValue={`${latestYear} Dollars`}
            rangeName="settings__dollar_mode"
            colCount={8}
          />
        </HStack>
      </SidebarSection>

      {/* Legend */}
      <SidebarSection title="Legend" slug="legend">
        <LegendEntry color={theme.colors.parties.dem}>To Democrats</LegendEntry>
        <LegendEntry color={theme.colors.parties.rep}>
          To Republicans
        </LegendEntry>
        <LegendEntry color={theme.colors.parties.nonCoded}>
          Non-Coded
        </LegendEntry>
      </SidebarSection>

      {/* Method Notes */}
      <SidebarSection title="Notes" slug="notes">
        {/* TODO: inline richtext type bolding/links/etc */}
        {/* <Paragraph>
        Scale: Shared uses the same axis range across cycles. Individual lets
        each cycle use its own range.
      </Paragraph> */}
        <Paragraph>{dollarModeDescription}</Paragraph>
        <Paragraph>
          Non-Coded = Total Contributions - To Democrats - To Republicans.
        </Paragraph>
        <Paragraph>It does not mean politically neutral.</Paragraph>
      </SidebarSection>

      {/* Sources */}
      {/* TODO: inflation number sources */}
      <SidebarSection title="Sources" slug="sources">
        {/* Inflation CPI-U Data */}
        <HStack>
          <Text colCount={8}>Inflation CPI-U Data:</Text>
          <Link href="https://www.bls.gov/regions/mid-atlantic/data/consumerpriceindexhistorical_us_table.htm">
            BLS
          </Link>
        </HStack>

        {/* TODO: refactor with inline styling once implemented */}
        <HStack>
          <Text debug colCount={8}>
            Contributions Data:
          </Text>
          <Link href="https://www.opensecrets.org/elections-overview/biggest-donors">
            OpenSecrets.org
          </Link>
        </HStack>

        {/* Contributions Data */}
        <VStack>
          <HStack>
            {...[2026, 2024, 2022, 2020].map((year) => (
              <Link
                href={makeCycleUrl(year)}
                colCount={4}
                styles={{ hAlign: "center" }}
              >
                {year}
              </Link>
            ))}
          </HStack>
          <HStack>
            {...[2018, 2016, 2014, 2012].map((year) => (
              <Link
                href={makeCycleUrl(year)}
                colCount={4}
                styles={{ hAlign: "center" }}
              >
                {year}
              </Link>
            ))}
          </HStack>
          <HStack>
            {...[2010].map((year) => (
              <Link
                href={makeCycleUrl(year)}
                colCount={4}
                styles={{ hAlign: "center" }}
              >
                {year}
              </Link>
            ))}
          </HStack>
        </VStack>
      </SidebarSection>
    </LayoutRegion>
  );
};

type SidebarSectionProps = {
  title: string;
  gutter?: number;
  slug?: string;
  debug?: boolean;
  children: RenderChildren;
};

const SidebarSection: ComponentFn<SidebarSectionProps> = ({
  children,
  ...props
}) => (
  <VStack
    debug={props.debug}
    slug={`sidebar-section-${props.slug ?? getIncrementingId("ss-section")}`}
  >
    <SectionHeader>{props.title}</SectionHeader>
    <VStack
      debug={props.debug}
      slug={`sidebar-section-${props.slug ?? getIncrementingId("ss-section-content")}_content}`}
      gutter={props.gutter}
    >
      {children}
    </VStack>
  </VStack>
);

type SectionHeaderProps = {
  children: string;
};

const SectionHeader: ComponentFn<SectionHeaderProps> = ({ children }) => (
  <Text styles={{ bold: true, color: theme.colors.sidebarHeader }}>
    {children}
  </Text>
);

type LegendRowProps = {
  children: string;
  color: string;
};

const LegendEntry = ({ children, color }: LegendRowProps) => (
  <Text styles={{ color }}>{`■ ${children}`}</Text>
);

/** TODO: exposed type issue: props-less component accepts *any* props */
const DotSep: ComponentFn = () => (
  <Text colCount={1} styles={{ bold: true, hAlign: "center" }}>
    .
  </Text>
);

const makeCycleUrl = (year: number) =>
  `https://www.opensecrets.org/elections-overview/biggest-donors?cycle=${year}`;
