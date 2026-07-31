import { ComponentFn } from "@/render-context";
import { Styles } from "@/styles";
import { Text } from "./Text";

type ParagraphProps = {
  value: string;
  styles?: Omit<Styles, "wrap">;
  colCount?: number;
  children: string;
};

export const Paragraph: ComponentFn<ParagraphProps> = ({
  children,
  styles,
  ...rest
}) => <Text {...rest} styles={{ ...styles, wrap: true }} value={children} />;
