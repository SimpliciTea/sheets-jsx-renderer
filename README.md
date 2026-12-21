# sheets

Build & Deploy Google Sheets dashboards [like this](https://docs.google.com/spreadsheets/d/1TSeLF_dK9u9S5ZC2EF_nG-UMmRrURbw9wySeEXcaSfk/edit?usp=sharing):

<img width="1728" height="891" alt="image" src="https://github.com/user-attachments/assets/1cf949e9-cf7a-47eb-8894-aa8e36425623" />


In a familiar box model like this:

[debug-render.webm](https://github.com/user-attachments/assets/452250b6-17b8-4597-8594-541877b99975)

With familiar, componentized, local code like this:

```tsx
type SidebarProps = {
  latestYear: number;
};

export const Sidebar: ComponentFn<SidebarProps> = ({ latestYear }) => {
  const dollarModeDescription = `Dollar Mode: Toggles graphs between ${latestYear} Dollar (inflation-adjusted) and nominal dollars (non-adjusted)`;

  return (
    <LayoutRegion regionSlug="sidebar" gutter={3}>
      {/* Settings */}
      <SidebarSection title="Settings" slug="settings">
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
        <Paragraph>{dollarModeDescription}</Paragraph>
        <Paragraph>
          Non-Coded = Total Contributions - To Democrats - To Republicans.
        </Paragraph>
        <Paragraph>It does not mean politically neutral.</Paragraph>
      </SidebarSection>

      {/* Sources */}
      <SidebarSection title="Sources" slug="sources">
        {/* Inflation CPI-U Data */}
        <HStack>
          <Text colCount={8}>Inflation CPI-U Data:</Text>
          <Link href="https://www.bls.gov/regions/mid-atlantic/data/consumerpriceindexhistorical_us_table.htm">
            BLS
          </Link>
        </HStack>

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
```
