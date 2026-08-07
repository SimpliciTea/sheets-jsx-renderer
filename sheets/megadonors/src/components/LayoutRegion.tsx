import {
  applyRegionFormatting,
  getLayoutRegionDef,
  getLayoutRegionRange,
  LayoutRegionSlug,
} from "@/layout-config";
import {
  ComponentFn,
  RenderChildren,
  RenderContextProps,
  withNewRenderContext,
} from "@/render-context";
import { getCoverSheet, wipeRange } from "@/utils";

/**
 * TODO: rename this file - goofy with root `layout.tsx`
 */

/**
 * TODO:
 * - wrapping
 * - distributing
 * - flowing (growing/shrink/gap children)
 * - better global tagging/naming/slug handling for debugging
 */

/**
 * VARIANTS
 */

type LayoutRegionProps = Omit<
  RenderContextProps,
  "colSpan" | "rowSpan" | "padX" | "padY" | "slug"
> & {
  regionSlug: LayoutRegionSlug;
};

export const LayoutRegion: ComponentFn<LayoutRegionProps> = ({
  regionSlug,
  ...props
}: LayoutRegionProps): JSX.Element => {
  // TODO: probably the sheetRef (or it's name) could/should live on the LayoutRegionDef?
  const coverSheet = getCoverSheet();

  const def = getLayoutRegionDef(regionSlug);
  const range = getLayoutRegionRange(coverSheet, regionSlug, props.debug);

  wipeRange(range);
  applyRegionFormatting(coverSheet, regionSlug);

  return withNewRenderContext({
    ...props,
    slug: `LAYOUT-${regionSlug}`,
    colSpan: range.getNumColumns(),
    rowSpan: range.getNumRows(),
    padX: def.padding?.includes("X") ? 1 : 0,
    padY: def.padding?.includes("Y") ? 1 : 0,
  });
};

type HStackProps = Omit<RenderContextProps, "orientation"> & {
  children: RenderChildren;
};

export const HStack: ComponentFn<HStackProps> = (props: HStackProps) =>
  withNewRenderContext({ ...props, orientation: "row" });

type VStackProps = Omit<RenderContextProps, "orientation">;

export const VStack: ComponentFn<VStackProps> = (props: VStackProps) =>
  withNewRenderContext({ ...props, orientation: "col" });
