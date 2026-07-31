import {
  getLayoutRegionDef,
  getLayoutRegionRange,
  LayoutRegionSlug,
} from "@/layout";
import {
  ComponentFn,
  makeRenderContext,
  Orientation,
  RenderFn,
} from "@/render-context";
import { getCoverSheet, getIncrementingId, wipeRange } from "@/utils";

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

/**
 * TODO:
 * - maybe still just expose as HStack/VStack to disambiguate Region and LayoutRegion terms?
 * - wrapping
 * - distributing
 * - flowing (growing/shrink/gap children)
 * - better global tagging/naming/slug handling for debugging
 */

export const Region: ComponentFn<RegionProps> = (props) => {
  props.slug = `[Region] ${props.slug ?? getIncrementingId()}`;

  return (context) => {
    const state = makeRenderContext(props, context);
    if (props.debug) {
      // debugLogRenderContext(context, `${props.slug}: initial-parent-state`);
      // debugLogRenderContext(state, `${props.slug}: inital-state`);
    }

    for (const [i, child] of props.children?.entries() ?? []) {
      const renderedSize = child(state);
      const isLastChild = i === state.childCount - 1;

      state.advanceRenderPointer(renderedSize, isLastChild, props.debug);
    }

    return {
      renderedRowCount: state.renderedRowCount + 2 * (props.padY ?? 0),
      renderedColCount: state.renderedColCount + 2 * (props.padX ?? 0),
    };
  };
};

/**
 * VARIANTS
 */

type LayoutRegionProps = Omit<
  RegionProps,
  "colSpan" | "rowSpan" | "padX" | "padY" | "slug"
> & {
  regionSlug: LayoutRegionSlug;
};

export const LayoutRegion = ({
  children,
  ...props
}: LayoutRegionProps): JSX.Element => {
  // TODO: probably the sheetRef (or it's name) could/should live on the LayoutRegionDef?
  const coverSheet = getCoverSheet();

  const def = getLayoutRegionDef(props.regionSlug);
  const range = getLayoutRegionRange(coverSheet, props.regionSlug, props.debug);

  wipeRange(range);

  return (
    <Region
      {...props}
      slug={`LAYOUT-${props.regionSlug}`}
      colSpan={range.getNumColumns()}
      rowSpan={range.getNumRows()}
      padX={def.padding?.includes("X") ? 1 : 0}
      padY={def.padding?.includes("Y") ? 1 : 0}
    >
      {children}
    </Region>
  );
};

type HStackProps = Omit<RegionProps, "orientation">;

export const HStack: ComponentFn<HStackProps> = ({ children, ...rest }) => (
  <Region orientation="row" {...rest}>
    {children}
  </Region>
);

type VStackProps = Omit<RegionProps, "orientation">;

export const VStack: ComponentFn<VStackProps> = ({ children, ...rest }) => (
  <Region orientation="col" {...rest}>
    {children}
  </Region>
);
