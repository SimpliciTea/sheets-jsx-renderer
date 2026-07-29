import type { RenderContext } from "./render-context";

/** TODO:
 * - LogLevel named loggers
 */

type StructuredEntry = { message: string; payload: Record<string, unknown> };
type StringifiedEntry = string[];

export type LogEntry = StructuredEntry | StringifiedEntry;

export let runLogs: LogEntry[] | undefined = undefined;

// helper to log in a format where obj property order survives runtime serializatino boundary
const stringifyEntry = ({ message, payload }: StructuredEntry) => [
  message,
  ...Object.entries(payload).map(([k, v]) => `${k.padEnd(24)}${String(v)}`),
];

/**
 * in AppsScript environment, inclusion of "message" key will result in
 * structured JSON logging for the rest of the passed object payload properties;
 *
 * Omission will result in the message property containing whatever `.toString()`
 * on the payload emits, e.g. [object Object] type stuff
 */
export const debugLog = (
  payload: Record<string, unknown>,
  stringifyRunLogEntry = false,
) => {
  if (!runLogs) runLogs = [];

  const message =
    typeof payload.message === "string" ? payload.message : "debug-log-sheets";

  const entry = { message, payload };

  // append to run logs, returned to caller at end of run
  runLogs.push(stringifyRunLogEntry ? stringifyEntry(entry) : entry);

  // log to cloud logger; only prints "message" in AppsScript UI view, so...
  Logger.log(entry);

  // manually print logged object to AppsScript UI view via `console.log`
  console.log(payload);
};

const isRange = (value: unknown): value is Range =>
  typeof value === "object" && value !== null && "getA1Notation" in value;

const isSheet = (value: unknown): value is Sheet =>
  typeof value === "object" &&
  value !== null &&
  "getSheetId" in value &&
  !("getSheetById" in value); // <- distinguishes between `Sheet` and `Spreadsheet` class

const formatSheetsClassValues = (context: RenderContext) =>
  Object.fromEntries(
    Object.entries(context).map(([k, v]) => [
      k,
      isRange(v) ? v.getA1Notation() : isSheet(v) ? v.getSheetName() : v,
    ]),
  );

export const debugLogRenderContext = (
  context: RenderContext,
  message?: string,
) => {
  debugLog(
    {
      message: message ?? `${context.slug}: render-context`,
      ...formatSheetsClassValues(context),
    },
    true,
  );
};

export const debugLogRenderPointer = (
  context: RenderContext,
  message?: string,
) => {
  debugLog(
    {
      message: message ?? `render-pointer: ${context.slug}`,
      renderPointer: context.renderPointer.getA1Notation(),
      pointerColOffset: context.pointerColOffset,
      pointerRowOffset: context.pointerRowOffset,
    },
    true,
  );
};
