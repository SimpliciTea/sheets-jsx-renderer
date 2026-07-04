import { copyFile } from "node:fs/promises";
import { build } from "esbuild";

const outDir = "_dist";

await build({
  entryPoints: ["src/entrypoints.ts"],
  bundle: true,
  outfile: `${outDir}/charts.js`,
  platform: "browser",
  format: "iife",
  target: "es2020",
  tsconfig: "tsconfig.json",
  minify: false,
  sourcemap: false,
});

await copyFile("appsscript.json", `${outDir}/appsscript.json`);
