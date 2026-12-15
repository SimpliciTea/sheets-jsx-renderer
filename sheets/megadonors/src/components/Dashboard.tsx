import { ComponentFn } from "@/render-context";
import { Content } from "./Content";
import { HStack } from "./LayoutRegion";
import { Sidebar } from "./Sidebar";

type DashboardProps = {
  latestYear: number;
};

export const Dashboard: ComponentFn<DashboardProps> = ({ latestYear }) => (
  <HStack>
    <Sidebar latestYear={latestYear} />
    <Content latestYear={latestYear} />
  </HStack>
);
