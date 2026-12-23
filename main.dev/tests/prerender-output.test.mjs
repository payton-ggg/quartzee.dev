import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { createServer } from "vite";

const root = resolve(import.meta.dirname, "..");

test("renderAppHtml prerenders full portfolio markup safely in Node", async () => {
  const vite = await createServer({
    root,
    server: { middlewareMode: true },
    appType: "custom",
    logLevel: "silent",
  });
  try {
    const { renderAppHtml } = await vite.ssrLoadModule("/src/prerender.tsx");
    const html = renderAppHtml();

    assert.match(html, /platon marynych/i);
    assert.match(html, /Платон Маринич/);
    assert.match(html, /Zernote/);
    assert.match(html, /DevelopsToday/);
    assert.match(html, /Ontheproduct/);
    assert.match(html, /Kazaar Fragrances/);
    assert.match(html, /KeyCRM/);
    assert.match(html, /platonmarynych@gmail\.com/);
    assert.match(html, /https:\/\/story\.platon\.best/);
    assert.match(html, /Telegram Bot API/);
  } finally {
    await vite.close();
  }
});

test("dist/index.html contains prerendered HTML after build", () => {
  const distHtml = readFileSync(resolve(root, "dist/index.html"), "utf8");
  assert.doesNotMatch(distHtml, /<div id="root"><\/div>/);
  assert.match(
    distHtml,
    /<div id="root">[\s\S]*platon marynych[\s\S]*Zernote[\s\S]*DevelopsToday[\s\S]*Ontheproduct[\s\S]*<\/div>/i,
  );
  assert.doesNotMatch(distHtml, /quartzee\.dev/i);
});
