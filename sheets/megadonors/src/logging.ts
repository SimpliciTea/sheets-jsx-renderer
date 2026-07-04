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
export const debugLog = (
  payload: Record<string, unknown>,
  message = "debug-log-sheets",
) => {
  if (!runLogs) runLogs = [];

  const entry = { message, payload };

  runLogs.push(entry);
  console.log(entry);
  Logger.log(entry);
};
