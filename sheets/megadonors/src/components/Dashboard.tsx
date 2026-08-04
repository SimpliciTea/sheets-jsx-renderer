import { ComponentFn } from "@/render-context";
import { Content } from "./Content";
import { HStack } from "./Layout";
import { Sidebar } from "./Sidebar";

export const Dashboard: ComponentFn = () => (
  <HStack>
    <Sidebar />
    <Content />
  </HStack>
);
