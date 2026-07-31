import { CellProps, cell } from "./components/Text";
import {
  ComponentFn,
  IntrinsicComponentFn,
  RenderFn,
  ScalarValue,
} from "./render-context";
import { assertUnreachable } from "./utils";

export type JsxNode = RenderFn | JsxNode[] | ScalarValue | undefined;

declare global {
  namespace JSX {
    export type Element = RenderFn;

    export type ElementChildrenAttribute = {
      // biome-ignore lint/complexity/noBannedTypes: *
      children: {};
    };

    export type IntrinsicElements = {
      cell: CellProps;
    };
  }
}

const intrinsicElements = {
  cell: cell,
} as const satisfies Record<
  keyof JSX.IntrinsicElements,
  IntrinsicComponentFn<any>
>;

type IntrinsicElementTag = keyof typeof intrinsicElements;

const flattenChildren = (node: JsxNode): RenderFn[] => {
  if (!node) return [];

  if (Array.isArray(node)) return node.flatMap(flattenChildren);

  return [node];
};

type RuntimeComponentProps = { children?: JsxNode };
type RuntimeIntrinsicProps = { children?: ScalarValue };

const isIntrinsicElementTag = (
  value: string | ComponentFn<any>,
): value is IntrinsicElementTag => typeof value === "string";

export const jsx = <
  K extends object,
  T extends (IntrinsicElementTag & {}) | ComponentFn<K>,
>(
  nameOrComponent: T,
  props: K & (RuntimeComponentProps | RuntimeIntrinsicProps),
): RenderFn => {
  const { children, ...rest } = props;

  if (isIntrinsicElementTag(nameOrComponent)) {
    switch (nameOrComponent) {
      case "cell":
        return intrinsicElements[nameOrComponent](props);
      default:
        assertUnreachable(nameOrComponent);
    }
    const intrinsic = intrinsicElements[nameOrComponent as IntrinsicElementTag];
    return intrinsic(rest as (typeof IntrinsicElements)[]);
  }

  const component =
    typeof nameOrComponent === "function"
      ? nameOrComponent
      : intrinsicElements[nameOrComponent];

  return component({ ...(rest as T), children: flattenChildren(children) });
};

export const jsxs = jsx;
