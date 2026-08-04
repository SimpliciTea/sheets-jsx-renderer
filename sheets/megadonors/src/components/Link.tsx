import { ComponentFn, getAvailableColSpace } from "@/render-context";
import { applyStyles, Styles } from "@/styles";
import { theme } from "@/theme";
import {
  getTextRenderColCount,
  getTextRenderRowCount,
} from "@/utils/text-render-metrics";

type LinkProps = {
  href: string;
  styles?: Styles;
  colCount?: number;
  debug?: boolean;
  preciseMeasure?: boolean;
  children: string | number;
};

// TODO: work theming into new render component pattern
// TODO: as primitive, should perhaps just be RichText()?
export const Link: ComponentFn<LinkProps> = (props, ctx) => {
  const { children: label } = props;

  const resolvedStyles = {
    fontSize: 10,
    color: theme.colors.sidebarLink, // TODO - region/default/inheritance w/e?
    fontLine: "underline",
    wrap: props.styles?.wrap ?? false,
    ...props.styles,
  } as const;

  const compiledTextStyle = applyStyles(ctx.renderPointer, resolvedStyles);

  const parsedLabel = label.toString();

  const colCount =
    props.colCount ??
    getTextRenderColCount(
      ctx,
      parsedLabel,
      resolvedStyles,
      props.preciseMeasure,
      props.debug,
    );
  const rowCount = getTextRenderRowCount(ctx, parsedLabel, resolvedStyles);

  if (ctx.orientation === "row" && !resolvedStyles?.wrap) {
    if (getAvailableColSpace(ctx) < colCount) {
      throw new Error("Non-Wrapping Text cannot fit in parent row");
    }
  }

  const richText = SpreadsheetApp.newRichTextValue()
    .setText(parsedLabel)
    .setLinkUrl(props.href)
    .setTextStyle(compiledTextStyle)
    .build();

  return (
    <cell styles={resolvedStyles} colCount={colCount} rowCount={rowCount}>
      {richText}
    </cell>
  );
};
