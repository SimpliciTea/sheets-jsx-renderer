import { RenderContext } from "./render-context";
import { blendHexColors } from "./utils";

const config = {
  paintRenderBoxes: false,
  logRenderTree: false,
};

export const getDebugRenderBoxColor = (renderBoxDepth: number) => {
  const base = "#f6546a";
  const alpha = 0.05 + renderBoxDepth * 0.05;
  const color = blendHexColors(base, "#ffffff", alpha);

  return color;
};

export const debugPaintRenderBox = (ctx: RenderContext, range?: Range) => {
  if (!config.paintRenderBoxes) return;

  // paint specific range's box if passed; otherwise, paint the context's render boxes.
  if (range) {
    const debugColor = getDebugRenderBoxColor(ctx.renderBoxDepth + 1);
    range.setBackground(debugColor);
  } else {
    const { hasPadding, renderBoxDepth } = ctx;

    const rangeDepth = hasPadding ? renderBoxDepth - 1 : renderBoxDepth;
    const cRangeDepth = renderBoxDepth;

    const rangeColor = getDebugRenderBoxColor(rangeDepth);
    const cRangeColor = getDebugRenderBoxColor(cRangeDepth);

    ctx.range.setBackground(rangeColor);
    ctx.contentRange.setBackground(cRangeColor);
  }
};

export const debugPaintGutterBox = (ctx: RenderContext, gutter: number) => {
  if (!config.paintRenderBoxes || !gutter) return;

  const [colOffset, rowOffset] =
    ctx.orientation === "col" ? [0, -gutter] : [-gutter, 0];

  const [colCount, rowCount] =
    ctx.orientation === "col"
      ? [ctx.contentRangeColCount, gutter]
      : [gutter, ctx.renderedRowCount];

  const internalV = ctx.orientation === "row";
  const internalH = ctx.orientation === "col";

  ctx.renderPointer
    .offset(rowOffset, colOffset, rowCount, colCount)
    .setBorder(true, true, true, true, internalV, internalH);
};

export const renderTreeLogs: string[] = [];

// TODO: maybe split content, gutter, padding in renderResult for clarity/adding/logging sake?
export const debugLogRenderTree = (
  ctx: RenderContext,
  gutter: number,
  step: number,
) => {
  if (!config.logRenderTree) return;

  const pointer = [
    "->".padStart(ctx.renderBoxDepth * 2, " "),
    `[${ctx.slug}]:`,
  ].join(" ");

  const dir = ctx.orientation === "row" ? "cols" : "rows";
  const resolvedStep = step - gutter;
  const stepStr = `${dir} +${resolvedStep}`;

  const padStr = `px ${ctx.padX} py ${ctx.padY}`;

  renderTreeLogs.push(`${pointer} ${stepStr} ${padStr}`);
  if (gutter) {
    renderTreeLogs.push(`${pointer} gutter +${gutter}`);
  }
};
