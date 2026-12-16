import { readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { createServer } from "vite";

const root = resolve(import.meta.dirname, "..");
const distHtmlPath = resolve(root, "dist/index.html");
const rootPlaceholder = '<div id="root"></div>';

const vite = await createServer({
  root,
  server: { middlewareMode: true },
  appType: "custom",
  logLevel: "silent",
});

try {
  const { renderAppHtml } = await vite.ssrLoadModule("/src/prerender.tsx");
  const renderedHtml = renderAppHtml();
  if (!renderedHtml || !renderedHtml.trim()) {
    throw new Error("Prerender produced empty HTML");
  }

  const distHtml = readFileSync(distHtmlPath, "utf8");
  if (!distHtml.includes(rootPlaceholder)) {
    throw new Error(`Expected ${rootPlaceholder} placeholder in ${distHtmlPath}`);
  }

  const populatedHtml = distHtml.replace(
    rootPlaceholder,
    () => `<div id="root">${renderedHtml}</div>`,
  );
  writeFileSync(distHtmlPath, populatedHtml, "utf8");
  console.log(`Prerendered ${renderedHtml.length} chars into dist/index.html`);
} finally {
  await vite.close();
}
