import { getRootSheet } from "@/utils";
import { RenderContext, RenderNode } from "../render-context";
import { Styles } from "../styles";
import { theme } from "../theme";
import { Text } from "./Text";

type DropdownProps<T extends readonly string[] = []> = {
  initialValue: T[number];
  options: T;
  colCount?: number;
  rangeName?: string; // TODO: extract to generic home for component ranges?
  styles?: Styles;
};

/**
 * TODO:
 * - derive options/default value from named sheet range?
 * - set options as named sheet range?
 * - background color theming
 * - Let's probably end up passing this down to the <cell /> primitive as a Validation prop?
 */

type DropdownComponentFn = <T extends readonly string[]>(
  props: DropdownProps<T>,
  ctx: RenderContext,
) => RenderNode;

export const Dropdown: DropdownComponentFn = (
  { initialValue, options, rangeName, styles, ...rest },
  ctx,
) => {
  // TODO: applyDefaultStyles type pattern?
  const resolvedStyles = {
    backgroundColor: theme.colors.dropdownBg,
    ...styles,
  };

  // TODO: do these become duplicates in sheets object model on subsequent runs? or fall off after AS invocation?
  const validationRule = SpreadsheetApp.newDataValidation()
    .requireValueInList([...options], true)
    .setAllowInvalid(false)
    .build();

  ctx.renderPointer.setDataValidation(validationRule);

  /**
   * for Named Ranges:
   * - lift up to somewhere generic? feels too specific here.
   * - Also need to manage duplicates.
   * - Also probably want to clear existing before building dash? .....although that's risky... mayb domain-slug-prefix for app-owned?
   * - can only read value from cell 1 - should we just use the render pointer?
   */
  if (rangeName) {
    getRootSheet().setNamedRange(rangeName, ctx.renderPointer);
  }

  return (
    <Text {...rest} styles={resolvedStyles}>
      {initialValue}
    </Text>
  );
};
