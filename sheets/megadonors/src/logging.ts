import type { RenderContext } from "./render-context";

export type LogEntry = {
  message: string;
  payload?: Record<string, unknown>;
};

export let runLogs: LogEntry[] | undefined = undefined;

/**
 * in AppsScript environment, inclusion of "message" key will result in
 * structured JSON logging for the rest of the passed object payload properties;
 *
 * Omission will result in the message property containing whatever `.toString()`
 * on the payload emits, e.g. [object Object] type stuff
 */
export const debugLog = (payload: Record<string, unknown>) => {
  if (!runLogs) runLogs = [];

  const message =
    typeof payload.message === "string" ? payload.message : "debug-log-sheets";

  const entry = { message, payload };

  // append to run logs, returned to caller at end of run
  runLogs.push(entry);

  // log to cloud logger; only prints "message" in AppsScript UI view, so...
  Logger.log(entry);

  // manually print logged object to AppsScript UI view via `console.log`
  console.log(payload);
};

export const _debugLogRenderContext = (
  context: RenderContext,
  message?: string,
) => {
  debugLog({
    ...context,
    range: context.range.getA1Notation(),
    contentRange: context.contentRange.getA1Notation(),
    renderPointer: context.renderPointer.getA1Notation(),
    message,
  });
};

export const _debugLogRenderPointer = (
  context: RenderContext,
  message?: string,
) => {
  debugLog({
    message: message ?? `render-pointer: ${context.slug}`,
    renderPointer: context.renderPointer.getA1Notation(),
    pointerColOffset: context.pointerColOffset,
    pointerRowOffset: context.pointerRowOffset,
  });
};
