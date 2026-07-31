import { RenderContext } from "./render-context";
import { blendHexColors } from "./utils";

export const debugPaintRenderBoxes = false;

export const getDebugRenderBoxColor = (renderBoxDepth: number) => {
  const base = "#f6546a";
  const alpha = 0.05 + renderBoxDepth * 0.05;
  const color = blendHexColors(base, "#ffffff", alpha);

  return color;
};

export const debugPaintRenderBox = (ctx: RenderContext, range?: Range) => {
  if (!debugPaintRenderBoxes) return;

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
