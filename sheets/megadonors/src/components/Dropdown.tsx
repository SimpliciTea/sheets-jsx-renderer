import { getRootSheet } from "@/utils";
import { RenderFn } from "../render-context";
import { Styles } from "../styles";
import { theme } from "../theme";
import { Text } from "./Text";

type DropdownProps<T extends readonly string[] = []> = {
  defaultValue: T[number];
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
 */

type DropdownComponentFn = <T extends readonly string[]>(
  props: DropdownProps<T>,
) => RenderFn;

export const Dropdown: DropdownComponentFn =
  ({ defaultValue, options, rangeName, styles: stylesFromProps, ...rest }) =>
  (context) => {
    // TODO: applyDefaultStyles type pattern?
    const styles = {
      backgroundColor: theme.colors.dropdownBg,
      ...stylesFromProps,
    };
    const textRenderFn = Text({ children: defaultValue, styles, ...rest });

    // TODO: do these become duplicates in sheets object model on subsequent runs? or fall off after AS invocation?
    const validationRule = SpreadsheetApp.newDataValidation()
      .requireValueInList([...options], true)
      .setAllowInvalid(false)
      .build();

    /**
     * TODO:
     *
     * Thinking this technically works 'cause the parent hasn't advanced the render yet,
     * but it's a touch decoupled and relies on implicit knowledge to stay correct...
     *
     * - should primitives also (or only) return their range after render?
     * - could a promise wrapper for .thenable be ergonomic?
     */
    const renderResult = textRenderFn(context);
    context.renderPointer.setDataValidation(validationRule);

    /**
     * for Named Ranges:
     * - lift up to somewhere generic? feels too specific here.
     * - Also need to manage duplicates.
     * - Also probably want to clear existing before building dash? .....although that's risky... mayb domain-slug-prefix for app-owned?
     * - can only read value from cell 1 - should we just use the render pointer?
     */
    if (rangeName) {
      getRootSheet().setNamedRange(rangeName, context.renderPointer);
    }

    return <Text>foo</Text>;
  };
