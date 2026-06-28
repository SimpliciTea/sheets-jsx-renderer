import { build } from "esbuild";
import { copyFile, mkdir, rm } from "node:fs/promises";

const outDir = "_dist";

await build({
  entryPoints: ["src/charts.ts"],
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
