import { ComponentFn } from "@/render-context";
import { Content } from "./Content";
import { HStack } from "./LayoutRegion";
import { Sidebar } from "./Sidebar";

export const Dashboard: ComponentFn = () => (
  <HStack>
    <Sidebar />
    <Content />
  </HStack>
);
