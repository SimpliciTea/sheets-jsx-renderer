# Rich Text and Links in Google Sheets Apps Script

This primer explains the main Google Sheets Apps Script APIs for text, rich
text, and links. It focuses on what each approach can express, what object owns
the formatting, and the practical limits of each API.

## Core Concepts

Google Sheets text rendering has several layers:

- **Cell values**: the actual value stored in a cell, such as a string, number,
  date, formula, or rich text value.
- **Range formatting**: formatting applied to entire cells or ranges.
- **Text styles**: reusable objects that describe font-level styling.
- **Rich text values**: string values with per-character style and link spans.
- **Formulas**: spreadsheet formulas such as `HYPERLINK(...)` that calculate
  the displayed value.

These layers can overlap, but they are not interchangeable. Range formatting
styles whole cells. Rich text styles substrings inside one cell. A formula can
display a link, but it is still a formula value, not a rich text value.

## Cell Value APIs

The basic write APIs are on `Range`:

```js
range.setValue("Plain text");
range.setValues([["A", "B"], ["C", "D"]]);
range.setFormula('=HYPERLINK("https://example.com", "Example")');
```

`setValue(...)` and `setValues(...)` write plain values unless the value passed
is a rich text value. `setFormula(...)` writes a formula string that Sheets
evaluates.

Use this layer when the cell content itself is the main concern. Styling can be
applied separately with range formatting or embedded into the value with rich
text.

## Range Formatting APIs

Range formatting methods apply to every cell in the target range, or to the
whole displayed text of each cell:

```js
range
  .setFontColor("#1a73e8")
  .setFontWeight("bold")
  .setFontSize(10)
  .setWrap(true)
  .setVerticalAlignment("top");
```

Common methods include:

- `setFontColor(color)`
- `setFontWeight("normal" | "bold")`
- `setFontStyle("normal" | "italic")`
- `setFontSize(size)`
- `setFontFamily(fontFamily)`
- `setWrap(isWrapEnabled)`
- `setHorizontalAlignment(alignment)`
- `setVerticalAlignment(alignment)`
- `setTextStyle(textStyle)`
- `setTextStyles(textStyles)`

Range formatting cannot make only part of a cell bold, colored, or linked. It
applies to the whole cell text. For substring-level styling, use a
`RichTextValue`.

## TextStyle and TextStyleBuilder

`TextStyle` is an immutable style object. Build it with
`SpreadsheetApp.newTextStyle()`:

```js
const linkStyle = SpreadsheetApp.newTextStyle()
  .setForegroundColor("#1a73e8")
  .setUnderline(true)
  .build();
```

Common `TextStyleBuilder` methods include:

- `setBold(isBold)`
- `setItalic(isItalic)`
- `setUnderline(isUnderline)`
- `setStrikethrough(isStrikethrough)`
- `setFontSize(size)`
- `setFontFamily(fontFamily)`
- `setForegroundColor(color)`

A `TextStyle` does not contain text and does not contain a URL. It only
describes appearance. It can be applied to a whole range with
`Range.setTextStyle(...)`, or to part of a rich text value with
`RichTextValueBuilder.setTextStyle(...)`.

## RichTextValue and RichTextValueBuilder

`RichTextValue` represents one cell's text plus optional style and link spans.
Build it with `SpreadsheetApp.newRichTextValue()`:

```js
const richText = SpreadsheetApp.newRichTextValue()
  .setText("Source: Example")
  .setTextStyle(0, 7, labelStyle)
  .setTextStyle(8, 15, linkStyle)
  .setLinkUrl(8, 15, "https://example.com")
  .build();

range.setRichTextValue(richText);
```

Important builder methods:

- `setText(text)`: sets the complete string.
- `setTextStyle(textStyle)`: applies a style to the full string.
- `setTextStyle(startOffset, endOffset, textStyle)`: applies a style to a
  substring.
- `setLinkUrl(url)`: applies one link to the full string.
- `setLinkUrl(startOffset, endOffset, url)`: applies a link to a substring.
- `build()`: returns the immutable `RichTextValue`.

Offsets are zero-based. `startOffset` is inclusive, and `endOffset` is
exclusive.

```js
const text = "Source: Example";
const start = text.indexOf("Example");
const end = start + "Example".length;
```

`Range.setRichTextValue(...)` writes one rich text value to one cell.
`Range.setRichTextValues(...)` writes a two-dimensional array of rich text
values to a rectangular range.

## Link Approaches

### Rich text links

Rich text links attach URLs to all or part of a cell's displayed text:

```js
SpreadsheetApp.newRichTextValue()
  .setText("Example")
  .setLinkUrl("https://example.com")
  .build();
```

or:

```js
SpreadsheetApp.newRichTextValue()
  .setText("Read Example")
  .setLinkUrl(5, 12, "https://example.com")
  .build();
```

Rich text links can have friendly display text and can be limited to a substring
inside the cell.

### HYPERLINK formulas

The spreadsheet formula `HYPERLINK(url, label)` displays a clickable label:

```js
range.setFormula('=HYPERLINK("https://example.com", "Example")');
```

This approach stores a formula in the cell. The displayed value is calculated by
Sheets. The formula result can be styled at the whole-cell level with range
formatting, but formula output is not the same as a rich text value with
multiple independent spans.

### Plain URL values and show-hyperlink behavior

When a cell contains a URL-like string, Sheets may display it as a hyperlink.
`Range.setShowHyperlink(showHyperlink)` controls whether hyperlinks are shown in
the range.

```js
range
  .setValue("https://example.com")
  .setShowHyperlink(true);
```

This approach is about URL-like cell values. It does not provide separate
friendly display text unless combined with another mechanism such as a formula
or rich text.

## Comparing the Approaches

| Approach | What it stores | Link display text | Substring styling | Substring links |
| --- | --- | --- | --- | --- |
| Plain value + range formatting | A normal cell value | Same as cell text | No | No |
| `Range.setTextStyle(...)` | Whole-cell style | Same as cell text | No | No |
| `RichTextValue` | Text plus style/link runs | Arbitrary text | Yes | Yes |
| `HYPERLINK(...)` formula | A formula | Formula label argument | Not as rich text spans | One formula-driven link |
| Plain URL + `setShowHyperlink(...)` | A URL-like string | Same as URL text | No | Whole URL-like cell |

## Capabilities and Limits

Rich text is cell-local. It describes the text inside one cell, not layout,
wrapping, alignment, background, borders, row height, column width, or merged
cell behavior. Those remain range/sheet formatting concerns.

Rich text spans are offset-based. If the text changes, offsets may need to be
recomputed. Derive offsets from the final string where possible.

Text style and link spans can overlap. Later builder calls can override earlier
styling for the same character range.

A `TextStyle` is visual only. Links are stored through rich text link methods,
not through `TextStyle`.

Formula links and rich text links are different cell representations. Replacing
a formula cell with a rich text value removes the formula. Replacing a rich text
cell with a formula removes the rich text value.

Bulk rich text writes require the same rectangular shape rules as
`setValues(...)`: the two-dimensional array passed to `setRichTextValues(...)`
must match the target range dimensions.

## Reading Rich Text

Use `Range.getRichTextValue()` for one cell or `Range.getRichTextValues()` for a
range:

```js
const richText = range.getRichTextValue();
const text = richText.getText();
const runs = richText.getRuns();
```

`RichTextValue.getText()` returns the plain string. `getRuns()` returns the
contiguous rich text runs, each with its own text style and optional link.

For whole-cell formatting, use range getters such as `getFontColor()`,
`getFontWeight()`, or `getTextStyle()`. Those inspect range-level cell
formatting, not necessarily every rich text span.

## References

- Google Apps Script `RichTextValueBuilder`:
  https://developers.google.com/apps-script/reference/spreadsheet/rich-text-value-builder
- Google Apps Script `RichTextValue`:
  https://developers.google.com/apps-script/reference/spreadsheet/rich-text-value
- Google Apps Script `TextStyleBuilder`:
  https://developers.google.com/apps-script/reference/spreadsheet/text-style-builder
- Google Apps Script `TextStyle`:
  https://developers.google.com/apps-script/reference/spreadsheet/text-style
- Google Apps Script `Range`:
  https://developers.google.com/apps-script/reference/spreadsheet/range
