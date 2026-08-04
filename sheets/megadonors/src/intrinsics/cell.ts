/** Terminal Component - currently the only "intrinsic element" type component */

import { debugPaintRenderBox } from "@/debug-toggles";
import { IntrinsicComponentFn, ScalarValue } from "@/render-context";
import { applyStyles, Styles } from "@/styles";

const isRichTextValue = (
  value: ScalarValue | RichTextValue,
): value is RichTextValue =>
  typeof value === "object" && value !== null && "getRuns" in value;

export type CellProps = {
  colCount: number;
  rowCount: number;
  styles?: Styles;
  children: ScalarValue | RichTextValue;
};

export const cell: IntrinsicComponentFn<CellProps> = (
  { colCount, rowCount, styles, children }: CellProps,
  ctx,
) => {
  const cellRange = ctx.renderPointer.offset(0, 0, rowCount, colCount).merge();

  if (isRichTextValue(children)) {
    cellRange.setRichTextValue(children);
  } else {
    cellRange.setValue(children);
  }

  applyStyles(cellRange, styles);

  debugPaintRenderBox(ctx, cellRange);

  return {
    rowCount: colCount,
    colCount: rowCount,
  };
};
