import { debugPaintRenderBoxes, getDebugRenderBoxColor } from "@/debug-toggles";
import {
  ComponentFn,
  getAvailableColSpace,
  IntrinsicComponentFn,
  ScalarValue,
} from "@/render-context";
import { applyStyles, Styles } from "@/styles";
import {
  getTextRenderColCount,
  getTextRenderRowCount,
} from "@/utils/text-render-metrics";

type TextProps = {
  children: string;
  styles?: Styles;
  colCount?: number;
};

// TODO: explore SpreadsheetApp text styles?
// TODO: use set options API?
// TODO: Maybe this should just be Value? as the cell level primitive? Seems like that's a good base, can create others off it?
export const Text: ComponentFn<TextProps> =
  ({ styles, colCount, children: value }) =>
  (context) => {
    const resolvedColCount = colCount ?? getTextRenderColCount(context, value);
    const rowCount = getTextRenderRowCount(context, value);

    if (context.orientation === "row" && !styles?.wrap) {
      if (getAvailableColSpace(context) < resolvedColCount) {
        throw new Error("Non-Wrapping Text cannot fit in parent row");
      }
    }

    return (
      <cell
        colCount={resolvedColCount}
        rowCount={rowCount}
        styles={styles ?? {}}
      >
        {value}
      </cell>
    );
  };

/** Terminal Component - currently the only "intrinsic element" type component */

export type CellProps = {
  colCount: number;
  rowCount: number;
  styles: Styles;
  children: ScalarValue;
};

export const cell: IntrinsicComponentFn<CellProps> =
  ({ colCount, rowCount, styles, children }: CellProps) =>
  (context) => {
    const cellRange = context.renderPointer.offset(0, 0, rowCount, colCount);

    applyStyles(cellRange, styles);

    cellRange.setValue(children);

    if (debugPaintRenderBoxes) {
      const debugColor = getDebugRenderBoxColor(context.renderBoxDepth);
      cellRange.setBackground(debugColor);
    }

    return {
      renderedColCount: colCount,
      renderedRowCount: rowCount,
    };
  };
