import { buildCoverSheetCharts } from "./charts";
import { KnownError } from "./errors";
import { applyDashboardLayout } from "./layout";
import { renderSidebarContent } from "./sidebar-content";

export type EntrypointResult =
  | {
      success: true;
      data: unknown;
    }
  | {
      success: false;
      message: string;
      stack?: unknown;
      details?: string | Record<string, unknown>;
    };

type EntrypointFn = () => EntrypointResult;

const wrapEntrypointFn =
  <T>(fn: () => T): EntrypointFn =>
  () => {
    try {
      const res = fn();
      return { success: true, data: res };
    } catch (error) {
      const details = error instanceof KnownError ? error.details : undefined;
      const message = error instanceof Error ? error.message : undefined;
      const stack = error instanceof Error ? error.stack : undefined;

      return {
        success: false,
        message: message ?? "Unknown error",
        details,
        stack,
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
