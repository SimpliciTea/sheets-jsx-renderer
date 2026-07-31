import { copyFile } from "node:fs/promises";
import { build } from "esbuild";

const outDir = "_dist";

await build({
  // resolve: {
  //   alias: {
  //     "@": new URL("./src", import.meta.url).pathname,
  //   },
  // },
  entryPoints: ["@/entrypoints.ts"],
  bundle: true,
  outfile: `${outDir}/charts.js`,
  platform: "browser",
  format: "iife",
  target: "es2020",
  tsconfig: "tsconfig.json",
  minify: false,
  sourcemap: false,

  /** JSX */
  jsx: "transform",
  jsxDev: false,
  jsxImportSource: "@",
  jsxFactory: "jsx",
});

await copyFile("appsscript.json", `${outDir}/appsscript.json`);
