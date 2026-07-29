import { buildCoverSheetCharts } from "./charts";
import { KnownError } from "./errors";
import { applyDashboardLayout } from "./layout";
import type { LogEntry } from "./logging";
import { runLogs } from "./logging";
import { renderSidebarContent } from "./sidebar-content";

/**
 * TODO:
 * - AppsScript native errors escape script execution try/catch block and result in
 *   a top-level response that's independent of this try-catch... any way we can scoop that
 *   so that we're still getting our runLogs in the response?
 */

export type EntrypointResult =
  | {
      success: true;
      data: unknown;
      runLogs?: LogEntry[];
    }
  | {
      success: false;
      message: string;
      stack?: unknown;
      details?: string | Record<string, unknown>;
      runLogs?: LogEntry[];
    };

type EntrypointFn = () => EntrypointResult;

const wrapEntrypointFn =
  <T>(fn: () => T): EntrypointFn =>
  () => {
    try {
      const res = fn();
      return { success: true, data: res ?? null, runLogs };
    } catch (error) {
      const details = error instanceof KnownError ? error.details : undefined;
      const message = error instanceof Error ? error.message : undefined;
      const stack = error instanceof Error ? error.stack : undefined;

      return {
        success: false,
        message: message ?? "Unknown error",
        details,
        stack,
        runLogs,
      };
    }
  };

const exposeEntrypoints = (entrypoints: Record<string, () => unknown>) => {
  for (const [name, entrypoint] of Object.entries(entrypoints)) {
    // biome-ignore lint/suspicious/noExplicitAny: entrypoint
    (globalThis as any)[name] = wrapEntrypointFn(entrypoint);
  }
};

exposeEntrypoints({
  buildCoverSheetCharts,
  applyDashboardLayout,
  renderSidebarContent,
});
