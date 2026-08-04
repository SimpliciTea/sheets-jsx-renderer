import { ComponentFn, getAvailableColSpace } from "@/render-context";
import { Styles } from "@/styles";
import {
  getTextRenderColCount,
  getTextRenderRowCount,
} from "@/utils/text-render-metrics";

type TextProps = {
  children: string;
  debug?: boolean;
  styles?: Styles;
  colCount?: number;
  preciseMeasure?: boolean;
};

// TODO: explore wrapping alternative? maybe something that passes context in to the outer ComponentFn call?
export const Text: ComponentFn<TextProps> = (
  { debug, preciseMeasure, styles = {}, colCount, children: value },
  ctx,
) => {
  // TODO: styles rework, wrap defaults
  const resolvedStyles = { ...styles, wrap: styles?.wrap ?? false };

  const resolvedColCount =
    colCount ??
    getTextRenderColCount(ctx, value, resolvedStyles, preciseMeasure, debug);
  const rowCount = getTextRenderRowCount(ctx, value, resolvedStyles);

  if (ctx.orientation === "row" && !resolvedStyles?.wrap) {
    if (getAvailableColSpace(ctx) < resolvedColCount) {
      throw new Error("Non-Wrapping Text cannot fit in parent row");
    }
  }

  return (
    <cell
      colCount={resolvedColCount}
      rowCount={rowCount}
      styles={resolvedStyles}
    >
      {value}
    </cell>
  );
};
