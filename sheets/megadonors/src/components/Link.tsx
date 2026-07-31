import { debugPaintRenderBoxes, getDebugRenderBoxColor } from "@/debug-toggles";
import { ComponentFn, getAvailableColSpace } from "@/render-context";
import { applyStyles, Styles } from "@/styles";
import { theme } from "@/theme";
import {
  getTextRenderColCount,
  getTextRenderRowCount,
} from "@/utils/text-render-metrics";

type LinkProps = {
  label: string | number;
  href: string;
  styles?: Styles;
  colCount?: number;
  debug?: boolean;
};

// TODO: work theming into new render component pattern
// TODO: as primitive, should perhaps just be RichText()?
export const Link: ComponentFn<LinkProps> = (props) => (context) => {
  const resolvedStyles = {
    fontSize: 10,
    color: theme.colors.sidebarLink, // TODO - region/default/inheritance w/e?
    wrap: true,
    fontLine: "underline",
    ...props.styles,
  } as const;

  const compiledTextStyle = applyStyles(context.renderPointer, resolvedStyles);

  const parsedLabel = props.label.toString();

  const colCount =
    props.colCount ?? getTextRenderColCount(context, parsedLabel);
  const rowCount = getTextRenderRowCount(context, parsedLabel);

  if (context.orientation === "row" && !props.styles?.wrap) {
    if (getAvailableColSpace(context) < colCount) {
      throw new Error("Non-Wrapping Text cannot fit in parent row");
    }
  }

  const richText = SpreadsheetApp.newRichTextValue()
    .setText(parsedLabel)
    .setLinkUrl(props.href)
    .setTextStyle(compiledTextStyle)
    .build();

  context.renderPointer
    .offset(0, 0, rowCount, colCount)
    .merge()
    .setBackground(
      debugPaintRenderBoxes
        ? getDebugRenderBoxColor(context.renderBoxDepth + 1)
        : null,
    )
    .setRichTextValue(richText);

  return {
    renderedRowCount: rowCount,
    renderedColCount: colCount,
  };
};
