import pixelWidth from "string-pixel-width";
import type {
  FontLine,
  HAlign,
  LayoutRegionSlug,
  Orientation,
  VAlign,
} from "./layout";
import {
  getLayoutRegionDef,
  getLayoutRegionRange,
  pxToColSpan,
  pxToRowSpan,
} from "./layout";
import { debugLogRenderContext, debugLogRenderPointer } from "./logging";
import type { ComponentFn, RenderContext, RenderFn } from "./render-context";
import { getAvailableColSpace, makeRenderContext } from "./render-context";
import { theme } from "./theme";
import { assertUnreachable, getCoverSheet, wipeRange } from "./utils";

/**
 * TODOS:
 * - work in themeing better, link styles basic rn
 * - flex/automated grid spacing?
 * - assess ordering of file functions, what should be factored into own files
 * - Add slugs to all primitives/components by default? maybe that's a JSX compiler thing?
 */

export const Root = (children: RenderFn[]) => {
  const rootContext = makeRenderContext({ slug: "root" });
  return Region({ slug: "root", children })(rootContext);
};

export type RegionProps = {
  colSpan?: number;
  rowSpan?: number;
  orientation?: Orientation;
  gutter?: number;
  padX?: number;
  padY?: number;
  slug?: string;
  debug?: boolean;
  children?: RenderFn[];
};

let anonSlugId = 0;
const getAnonSlugId = () => ++anonSlugId;

/**
 * TODO:
 * - maybe still just expose as HStack/VStack to disambiguate Region and LayoutRegion terms?
 * - wrapping
 * - distributing
 * - flowing (growing/shrink/gap children)
 * - better global tagging/naming/slug handling for debugging
 */

// TODO NEXT: who owns including padding values in render pointer advancement?
export const Region: ComponentFn<RegionProps> = (props) => {
  props.slug = props.slug
    ? `[Region] ${props.slug}`
    : `[Region] ${getAnonSlugId()}`;

  return (context) => {
    const state = makeRenderContext(props, context);
    if (props.debug) {
      debugLogRenderContext(context, `${props.slug}: initial-parent-state`);
      debugLogRenderContext(state, `${props.slug}: inital-state`);
    }

    for (const child of props.children ?? []) {
      const renderedSize = child(state);
      state.advanceRenderPointer(renderedSize);
      if (props.debug)
        debugLogRenderPointer(state, `${props.slug}: post-child state`);
    }

    return {
      renderedRowCount: state.renderedRowCount + 2 * (props.padY ?? 0),
      renderedColCount: state.renderedColCount + 2 * (props.padX ?? 0),
    };
  };
};

type LayoutRegionProps = Omit<
  RegionProps,
  "colSpan" | "rowSpan" | "padX" | "padY" | "slug"
> & {
  regionSlug: LayoutRegionSlug;
};

export const LayoutRegion = (props: LayoutRegionProps): RenderFn => {
  // TODO: probably the sheetRef (or it's name) could/should live on the LayoutRegionDef?
  const coverSheet = getCoverSheet();

  const def = getLayoutRegionDef(props.regionSlug);
  const range = getLayoutRegionRange(coverSheet, def);

  wipeRange(range);

  return Region({
    ...props,
    slug: `LAYOUT-${props.regionSlug}`,
    colSpan: range.getNumColumns(),
    rowSpan: range.getNumRows(),
    padX: def.padding?.includes("X") ? 1 : 0,
    padY: def.padding?.includes("Y") ? 1 : 0,
    children: props.children,
  });
};

// TODO: should value be just... bare child text? not sure if there is any sense trying to make bare text children work?
//       or should value be a prop?
type TextProps = {
  value: string;
  styles?: RangeStyles;
  colCount?: number;
};

// TODO: explore SpreadsheetApp text styles?
// TODO: use set options API?
// TODO: Maybe this should just be Value? as the cell level primitive? Seems like that's a good base, can create others off it?
export const Text: ComponentFn<TextProps> = (props) => (context) => {
  setRangeStyles(context.renderPointer, props.styles);

  const colCount =
    props.colCount ?? getTextRenderColCount(context, props.value);
  const rowCount = getTextRenderRowCount(context, props.value);

  if (context.orientation === "row" && !props.styles?.wrap) {
    if (getAvailableColSpace(context) < colCount) {
      throw new Error("Non-Wrapping Text cannot fit in parent row");
    }
  }

  context.renderPointer
    .offset(0, 0, rowCount, colCount)
    .merge()
    .setValue(props.value);

  return {
    renderedRowCount: rowCount,
    renderedColCount: colCount,
  };
};

type LinkProps = {
  label: string | number;
  href: string;
  styles?: RangeStyles;
  colCount?: number;
};

// TODO: work theming into new render component pattern
// TODO: as primitive, should perhaps just be RichText()?
export const Link: ComponentFn<LinkProps> = (props) => (context) => {
  setRangeStyles(context.renderPointer, {
    ...props.styles,
    fontSize: props.styles?.fontSize ?? 10,
    color: props.styles?.color ?? theme.colors.sidebarLink, // TODO - region/default/inheritance w/e
    wrap: props.styles?.wrap ?? true,
    fontLine: props.styles?.fontLine ?? "underline",
  });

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
    .build();

  context.renderPointer
    .offset(0, 0, rowCount, colCount)
    .merge()
    .setRichTextValue(richText);

  return {
    renderedRowCount: rowCount,
    renderedColCount: colCount,
  };
};

// estimate from UI
const INNATE_CELL_H_PAD_PX = 4;

const supportedFonts = [
  "andale mono",
  "arial",
  "avenir",
  "avenir next",
  "comic sans ms",
  "courier new",
  "georgia",
  "helvetica",
  "impact",
  "inter",
  "times new roman",
  "trebuchet ms",
  "verdana",
  "webdings",
  "open sans",
  "tahoma",
  "quantify",
] as const;

const resolveFontFamily = (context: RenderContext) => {
  const family = context.renderPointer.getFontFamily().toLowerCase();
  return supportedFonts.find((f) => f === family) ?? "arial";
};

const getFontSizePx = (context: RenderContext) => {
  const sizePt = context.renderPointer.getFontSize();
  const sizePx = sizePt * (96 / 72);

  return sizePx;
};

const getTextWidth = (context: RenderContext, text: string) => {
  // TODO: do we need to read off pointer, or can we pass from known values? can we decouple from context? should we?
  const size = getFontSizePx(context);
  const weight = context.renderPointer.getFontWeight();
  const style = context.renderPointer.getFontStyle();
  const font = resolveFontFamily(context);

  const textWidth = pixelWidth(text, {
    font,
    size,
    bold: weight === "bold",
    italic: style === "italic",
  });

  return textWidth;
};

const estimateTextRenderHeight = (context: RenderContext, text: string) => {
  // TODO: scope to near context, e.g. fixed cols, offset render in row, etc
  const boundingWidthPx = context.contentRangePxWidth;
  const fontSizePt = context.renderPointer.getFontSize();
  const textWidthPx = getTextWidth(context, text);

  const lineCount = Math.max(1, Math.ceil(textWidthPx / boundingWidthPx));

  const lineHeightPx = Math.round(fontSizePt * 1.6);

  return {
    lineCount,
    lineHeightPx,
    textHeightPx: lineCount * lineHeightPx + 5,
  };
};

const getTextRenderRowCount = (context: RenderContext, text: string) => {
  const { textHeightPx } = estimateTextRenderHeight(context, text);
  return pxToRowSpan(textHeightPx, context.renderPointer.getRow());
};

const getTextRenderColCount = (context: RenderContext, text: string) => {
  const { lineCount } = estimateTextRenderHeight(context, text);

  if (lineCount > 1) return context.contentRangeColCount;

  const textWidthPx = getTextWidth(context, text);
  const withInnatePadding = textWidthPx + 2 * INNATE_CELL_H_PAD_PX;

  return pxToColSpan(withInnatePadding, context.renderPointer.getColumn());
};

type TextStyles = {
  fontSize?: number;
  fontWeight?: FontWeight;
  fontLine?: FontLine;
  color?: string;
};

type CellStyles = {
  hAlign?: HAlign;
  vAlign?: VAlign;
  wrap?: boolean;
};

export type RangeStyles = TextStyles & CellStyles;

const typedKeys = <T extends Record<string, unknown>>(obj: T) =>
  Object.keys(obj) as Array<keyof T>;

// TODO: do we suffer any meaningful perf issues by individual vs. chained calls for styling?
// TODO: does it matter if we're gonna end up using cached textStyle objects?
const setRangeStyles = (range: Range, styles: RangeStyles = {}) => {
  for (const key of typedKeys(styles)) {
    switch (key) {
      case "fontSize": {
        if (styles[key] !== undefined) range.setFontSize(styles[key]);
        break;
      }
      case "color": {
        if (styles[key] !== undefined) range.setFontColor(styles[key]);
        break;
      }
      case "fontWeight": {
        if (styles[key] !== undefined) range.setFontWeight(styles[key]);
        break;
      }
      case "hAlign": {
        if (styles[key] !== undefined)
          range.setHorizontalAlignment(styles[key]);
        break;
      }
      case "fontLine": {
        if (styles[key] !== undefined) range.setFontLine(styles[key]);
        break;
      }
      case "vAlign": {
        if (styles[key] !== undefined) range.setVerticalAlignment(styles[key]);
        break;
      }
      case "wrap": {
        if (styles[key] !== undefined) range.setWrap(styles[key]);
        break;
      }
      default:
        assertUnreachable(key);
    }
  }
};

type HStackProps = Omit<RegionProps, "orientation">;

export const HStack: ComponentFn<HStackProps> = (props) =>
  Region({ orientation: "row", ...props });

type VStackProps = Omit<RegionProps, "orientation">;

export const VStack: ComponentFn<VStackProps> = (props) =>
  Region({ orientation: "col", ...props });
