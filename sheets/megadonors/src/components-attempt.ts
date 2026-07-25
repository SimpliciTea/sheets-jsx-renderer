import pixelWidth from "string-pixel-width";
import type { Orientation } from "./layout";
import { getColWidth } from "./layout";
import { debugLog } from "./logging";
import { getLayoutRegion } from "./sidebar-content";
import { theme } from "./theme";
import { assertUnreachable, getCoverSheet } from "./utils";

const _debugLogRegionState = (state: RegionState) => {
  debugLog({
    ...state,
    range: state.range.getA1Notation(),
    contentRange: state.contentRange.getA1Notation(),
    renderPointer: state.renderPointer.getA1Notation(),
  });
};

const wipeRange = (range: Range) => {
  range.clearContent();
  range.breakApart();
};

// TODO: return current parent state fns from components?
export const renderSidebarContentFoo = () => {
  const coverSheet = getCoverSheet();

  const layoutRegion = getLayoutRegion(coverSheet, "sidebar");
  wipeRange(layoutRegion.range);

  renderRoot([
    Region({
      orientation: "row",
      slug: "dashboard",
      children: [
        Region({
          slug: "sidebar",
          colSpan: layoutRegion.range.getNumColumns(),
          padX: 1,
          padY: 1,
          gutterN: 2,
          children: [
            SidebarSection({
              title: "Legend",
              children: [
                LegendEntry({
                  label: "To Democrats",
                  color: theme.colors.parties.dem,
                }),
                LegendEntry({
                  label: "To Republicans",
                  color: theme.colors.parties.rep,
                }),
                LegendEntry({
                  label: "Non-Coded",
                  color: theme.colors.parties.nonCoded,
                }),
              ],
            }),
            SidebarSection({
              title: "Method Notes",
              gutterN: 1,
              children: [
                Text({
                  styles: { wrap: true },
                  value:
                    "Scale: Shared uses the same axis range across cycles. Individual lets each cycle use its own range.",
                }),
                Text({
                  styles: { wrap: true },
                  value:
                    "Non-Coded = Total Contributions − To Democrats − To Republicans.",
                }),
                Text({
                  styles: { wrap: true },
                  value: "It does not mean politically neutral.",
                }),
              ],
            }),
            SidebarSection({
              title: "Sources",
              children: [
                Text({ value: "Contributions Data:" }),
                Region({
                  orientation: "row",
                  children: [],
                }),
              ],
            }),
          ],
        }),
      ],
    }),
  ]);
};

// renderText(props, "Contributions Data:", {
//   weight: "bold",
// });
// // grid imperative first
// props.orientation = "row";
// for (const year of [2024, 2022, 2020, 2018]) {
//   renderLink({
//     region: props,
//     text: year.toString(),
//     href: makeCycleUrl(year),
//     opts: { hAlign: "center", colCount: 4 },
//   });
// }
// props.orientation = "col";
// props.advanceRenderPointer();
// props.orientation = "row";
// for (const year of [2024, 2022, 2020, 2018]) {
//   renderLink({
//     region: props,
//     text: year.toString(),
//     href: makeCycleUrl(year),
//     opts: { hAlign: "center", colCount: 4 },
//   });
// }
// props.orientation = "col";
// props.advanceRenderPointer();

type RegionState = {
  props: RegionProps;
  range: Range;
  contentRange: Range;
  contentRangeColCount: number;
  contentRangeRowCount: number;
  contentRangePxWidth: number;
  renderPointer: Range;
  orientation: Orientation;

  // TODO: name here? something capturing "unflushed, should advance"?
  // TODO: how to handle when to increment cross-axis for given orientation?
  renderedColCount: number;
  renderedRowCount: number;
  pointerColOffset: number;
  pointerRowOffset: number;

  advanceRenderPointer: () => void;
};

const makeRegionState = (
  props: RegionProps,
  parent?: RegionState,
): RegionState => {
  // TODO: some kind of context-like setup would be good for global state like currently rendering sheets
  const sheet = getCoverSheet();
  const range = getRenderRegionRange(sheet, props, parent);
  const contentRange = getRenderRegionContentRange(sheet, range, props);
  const renderPointer = contentRange.getCell(1, 1);

  const cRangeStart = contentRange.getColumn();
  const contentRangeColCount = contentRange.getNumColumns();
  const contentRangeRowCount = contentRange.getNumRows();
  const contentRangePxWidth = Array(contentRangeColCount)
    .fill(null)
    .reduce((acc, _, i) => acc + getColWidth(cRangeStart + i), 0);

  const state: RegionState = {
    props,
    range,
    contentRange,
    contentRangeColCount,
    contentRangeRowCount,
    renderPointer,
    contentRangePxWidth,
    orientation: props.orientation ?? "col",
    renderedColCount: 0,
    renderedRowCount: 0,
    pointerColOffset: 0,
    pointerRowOffset: 0,
    advanceRenderPointer: () => advanceRenderPointer(state),
  };

  return state;
};

type RenderFn = (parentState: RegionState) => void;

// TODO: better approach for region root that doesn't get trapped with recurive parent dep?

type ComponentFn<T> = (props: T) => RenderFn;

type RegionProps = {
  colSpan?: number;
  rowSpan?: number;
  orientation?: Orientation;
  gutterN?: number;
  padX?: number;
  padY?: number;
  slug?: string;
  children?: RenderFn[];
};

const Region: ComponentFn<RegionProps> = (props) => {
  debugLog({ buildingRegion: props.slug ?? "anonymous" });
  return (parentState) => {
    debugLog({ renderingRegion: props.slug ?? "anonymous" });
    const ownState = makeRegionState(props, parentState);

    for (const child of props.children ?? []) {
      child(ownState);
      ownState.advanceRenderPointer();
    }

    // advance parent's render pointer
    if (parentState) {
      reportRenderSpace({
        region: parentState,
        rowCount: ownState.pointerRowOffset,
        colCount: ownState.pointerColOffset,
      });
    }
  };
};

const renderRoot = (children: RenderFn[]) => {
  const rootState = makeRegionState({ slug: "root" });

  // _debugLogRegionState(rootState);

  return Region({ slug: "root", children })(rootState);
};

type SidebarSectionProps = {
  title: string;
  gutterN?: number;
  children: RenderFn[];
};

const SidebarSection: ComponentFn<SidebarSectionProps> = (props) =>
  Region({
    slug: `sidebar-section-${props.title}`,
    children: [
      SectionHeader({ text: props.title }),
      Region({
        slug: `sidebar-section-${props.title}__content`,
        gutterN: props.gutterN,
        children: props.children,
      }),
    ],
  });

type SectionHeaderProps = {
  text: string;
};

const SectionHeader: ComponentFn<SectionHeaderProps> = (props) =>
  Text({
    value: props.text,
    styles: { fontWeight: "bold", color: theme.colors.sidebarHeader },
  });

type LegendRowProps = {
  label: string;
  color: string;
};
const LegendEntry = ({ label, color }: LegendRowProps) =>
  Text({ value: `■ ${label}`, styles: { color } });

const fudgeFactor = 1.1;
const lineHeightRatioAssumption = 1.6;

const estimateTextRenderHeight = (
  containerWidthPx: number,
  text: string,
  size = 10,
) => {
  const textWidth = pixelWidth(text, { font: "arial", size });
  const lineCount = Math.ceil((textWidth * fudgeFactor) / containerWidthPx);
  return lineCount * size * lineHeightRatioAssumption;
};

const getTextRenderRowCount = (
  renderPointer: Range,
  containerWidthPx: number,
  text: string,
) => {
  const fontSize = renderPointer.getFontSize();
  const textHeightPx = estimateTextRenderHeight(
    containerWidthPx,
    text,
    fontSize,
  );
  const sheet = renderPointer.getSheet();

  const startRow = renderPointer.getRow();
  let pointer = startRow;
  let acc = sheet.getRowHeight(startRow);

  while (acc < textHeightPx) {
    pointer++;
    acc += sheet.getRowHeight(pointer);
  }

  return pointer - startRow + 1;
};

type HAlign = "left" | "center" | "right" | "normal";
type VAlign = "top" | "middle" | "bottom";
type FontLine = "underline" | "line-through" | "none";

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

type RangeStyles = TextStyles & CellStyles;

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

// TODO: should value be just... bare child text? not sure if there is any sense trying to make bare text children work?
//       or should value be a prop?
type TextProps = {
  value: string;
  styles?: RangeStyles;
  colCount?: number;
};

// TODO: explore SpreadsheetApp text styles?
// TODO: use set options API?
const Text: ComponentFn<TextProps> = (props) => (regionState) => {
  setRangeStyles(regionState.renderPointer, {
    ...props.styles,
    wrap: props.styles?.wrap ?? true,
  });

  const colCount = props.colCount ?? regionState.contentRangeColCount;
  const rowCount = getTextRenderRowCount(
    regionState.renderPointer,
    regionState.contentRangePxWidth,
    props.value,
  );

  // TODO: potential perf test, merge before styling? if so, be sure row count is measured with resolved text size
  regionState.renderPointer
    .offset(0, 0, rowCount, colCount)
    .merge()
    .setValue(props.value);

  // record used space and advance render pointer
  reportRenderSpace({ region: regionState, rowCount, colCount });
};

type LinkProps = {
  label: string;
  href: string;
  styles?: RangeStyles;
  colCount?: number;
};

const Link: ComponentFn<LinkProps> = (props) => (regionState) => {
  setRangeStyles(regionState.renderPointer, {
    ...props.styles,
    wrap: props.styles?.wrap ?? true,
    fontLine: props.styles?.fontLine ?? "underline",
  });

  // collect config w. fallback defaults
  const colCount = props.colCount ?? regionState.contentRangeColCount;
  const rowCount = getTextRenderRowCount(
    regionState.renderPointer,
    regionState.contentRangePxWidth,
    props.label,
  );

  const size = opts?.size ?? region.def.defaultFontSize ?? 10;
  const color = opts?.color ?? region.def.defaultLinkColor ?? null;
  const weight = opts?.weight ?? "normal";
  const hAlign = opts?.hAlign ?? "normal";

  const richText = SpreadsheetApp.newRichTextValue()
    .setText(text)
    .setLinkUrl(href)
    .build();

  // render the stuff
  region.renderPointer
    .offset(0, 0, rowCount, colCount)
    .merge()
    .setFontLine("underline")
    .setWrap(true)
    .setVerticalAlignment("top")
    .setHorizontalAlignment(hAlign)
    .setRichTextValue(richText);

  // record used space and advance render pointer
  reportRenderSpace({ region, rowCount, colCount });
  region.advanceRenderPointer();

  return { renderedRowCount: rowCount, renderedColCount: colCount };
};

type RecordRenderSpaceParams = {
  region: RegionState;
  rowCount: number;
  colCount: number;
};

const reportRenderSpace = ({
  region,
  rowCount,
  colCount,
}: RecordRenderSpaceParams) => {
  switch (region.orientation) {
    case "row": {
      region.renderedColCount = colCount;
      region.renderedRowCount = Math.max(region.renderedRowCount, rowCount);
      break;
    }
    case "col": {
      region.renderedColCount = Math.max(region.renderedColCount, colCount);
      region.renderedRowCount = rowCount;
      break;
    }
    default:
      return assertUnreachable(region.orientation);
  }
};

/**
 * Concept:
 *
 * renderRegion(props, ({ props, children }) => {
 *   for (const )
 * })
 */

const advanceRenderPointer = (state: RegionState) => {
  let rowOffset: number;
  let colOffset: number;
  const gutterN = state.props.gutterN ?? 0;

  debugLog({
    slug: state.props.slug,
    gutter: gutterN,
  });

  // p sure only columns need carriage return as currently implemented?
  switch (state.orientation) {
    case "col": {
      [rowOffset, colOffset] = [
        state.renderedRowCount + gutterN,
        -state.pointerColOffset,
      ];

      state.renderedRowCount = 0;
      state.renderedColCount = 0;
      state.pointerColOffset = 0;
      state.pointerRowOffset += rowOffset;
      break;
    }
    case "row": {
      [rowOffset, colOffset] = [0, state.renderedColCount + gutterN];
      state.renderedColCount = 0;
      state.pointerColOffset += colOffset;
      break;
    }
    default:
      return assertUnreachable(state.orientation);
  }

  state.renderPointer = state.renderPointer.offset(rowOffset, colOffset);
};

const makeCycleUrl = (year: number) =>
  `https://www.opensecrets.org/elections-overview/biggest-donors?cycle=${year}`;

/**
 * rows:
 * - [block][block][block]
 * - advance Y to tallest block end + 1 + gutterN
 * - reset X to region region colStart
 */

/**
 * TODO: Sources Section
 * - [x] render header
 * - [ ] direct render grid of 8 text
 * - [ ] render a richtext segment in a string
 * - [ ] render a small grid
 * - [ ] auto-wrap render pointer when out of room for fixed width element
 * - [ ] auto-wrap for fluid width element
 */

// TODO: probably just split these instead of the series of ternaries?
//       or maybe something like... if not parent, create parent from sheet root space?
export const getRenderRegionRange = (
  sheet: Sheet,
  props: RegionProps,
  parent?: RegionState,
) => {
  const { colSpan, rowSpan } = props;

  const sheetMaxCols = sheet.getMaxColumns();
  const sheetMaxRows = sheet.getMaxRows();

  const [colStart, rowStart] = parent
    ? [parent.renderPointer.getColumn(), parent.renderPointer.getRow()]
    : [1, 1];

  const [availableColSpace, availableRowSpace] = parent
    ? [
        parent.contentRangeColCount - parent.pointerColOffset,
        parent.contentRangeRowCount - parent.pointerRowOffset,
      ]
    : [sheetMaxCols, sheetMaxRows];

  const resolvedColSpan = colSpan ?? availableColSpace;
  const resolvedRowSpan = rowSpan ?? availableRowSpace;

  if (resolvedColSpan > availableColSpace)
    throw new Error("No fitty parent width");

  if (resolvedRowSpan > availableRowSpace)
    throw new Error("No fitty parent height");

  return sheet.getRange(rowStart, colStart, resolvedRowSpan, resolvedColSpan);
};

export const getRenderRegionContentRange = (
  sheet: Sheet,
  boundingRange: Range,
  props: RegionProps,
) => {
  const { padX, padY } = props;

  if (!padX && !padY) return boundingRange;

  const pColSpan = boundingRange.getNumColumns();
  const pRowSpan = boundingRange.getNumRows();

  const pColStart = boundingRange.getColumn();
  const pRowStart = boundingRange.getRow();

  const pColEnd = pColStart + pColSpan - 1;
  const pRowEnd = pRowStart + pRowSpan - 1;

  const [colStart, colEnd] = padX
    ? [pColStart + padX, pColEnd - padX]
    : [pColStart, pColEnd];

  const [rowStart, rowEnd] = padY
    ? [pRowStart + padY, pRowEnd - padY]
    : [pRowStart, pRowEnd];

  const resolvedColSpan = colEnd - colStart + 1;
  const resolvedRowSpan = rowEnd - rowStart + 1;

  return sheet.getRange(rowStart, colStart, resolvedRowSpan, resolvedColSpan);
};
