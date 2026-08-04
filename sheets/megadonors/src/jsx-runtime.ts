import { CellProps, cell } from "./intrinsics/cell";
import {
  ComponentFn,
  IntrinsicComponentFn,
  RenderFn,
  RenderNode,
  renderNode,
} from "./render-context";

declare global {
  namespace JSX {
    export type Element = RenderNode;

    export type ElementChildrenAttribute = {
      // biome-ignore lint/complexity/noBannedTypes: *
      children: {};
    };

    export type IntrinsicElements = {
      cell: CellProps;
    };
  }
}

/**
 * TODO: considering dropping the "Intrinsic" naming here and swapping to something like
 *       "ValueComponent" for the basic elements which do the actual rendering a value to
 *       a sheet cell? I like the lowercase element semantics provided but Intrinsic not
 *       quite hitting right, as they are application space components still...
 */

type IntrinsicElementRegistry = {
  [K in keyof JSX.IntrinsicElements]: IntrinsicComponentFn<
    JSX.IntrinsicElements[K]
  >;
};

const intrinsicElements = {
  cell: cell,
} as const satisfies IntrinsicElementRegistry;

type IntrinsicElementTag = keyof typeof intrinsicElements;

/**
 * for `jsx()` fn, runtime type narrowing in-function with generics would still require
 * type assertion; opting for `any` esc hatch with overload call signatures instead
 */

export function jsx<T extends IntrinsicElementTag>(
  type: T,
  props: NoInfer<JSX.IntrinsicElements[T]>,
): RenderFn;

export function jsx<T extends object>(
  type: ComponentFn<T>,
  props: NoInfer<T>,
): RenderFn;

export function jsx(
  // biome-ignore-start lint/suspicious/noExplicitAny: *
  type: IntrinsicElementTag | ComponentFn,
  props: any,
  // biome-ignore-end lint/suspicious/noExplicitAny: *
): RenderFn {
  if (typeof type === "string") {
    return (context) => intrinsicElements[type](props, context);
  }

  return (context) => {
    const node = type(props, context);
    return renderNode(node, context);
  };
}

export const jsxs = jsx;
