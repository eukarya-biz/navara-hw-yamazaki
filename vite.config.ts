import { defineConfig, type Plugin } from "vite";
import { cpSync, existsSync } from "node:fs";
import { resolve } from "node:path";

// Navara は大気(atmosphere)・雲(cloud)・水(water)等のランタイムアセットを
// `new URL("assets/<kind>/<file>", import.meta.url)` で読み込む。Vite の本番ビルドは
// これらを自動出力しないため、ビルド後にバンドル位置（dist/assets/）配下の
// `assets/` へコピーして、本番（GitHub Pages）でも読み込めるようにする。
function copyNavaraRuntimeAssets(): Plugin {
  return {
    name: "copy-navara-runtime-assets",
    apply: "build",
    closeBundle() {
      const src = resolve("node_modules/@navara/three/dist/assets");
      const dst = resolve("dist/assets/assets");
      for (const kind of ["atmosphere", "cloud", "noise", "water"]) {
        const from = resolve(src, kind);
        if (existsSync(from)) cpSync(from, resolve(dst, kind), { recursive: true });
      }
    },
  };
}

// GitHub Pages（eukarya-biz.github.io/navara-hw-yamazaki/）で配信するため、
// 本番（build / preview = production mode）のみサブパスを base に設定する。
// ローカル開発（pnpm dev = development mode）は "/" のまま。
export default defineConfig(({ mode }) => ({
  base: mode === "production" ? "/navara-hw-yamazaki/" : "/",
  server: { port: 8080 },
  plugins: [copyNavaraRuntimeAssets()],
}));
