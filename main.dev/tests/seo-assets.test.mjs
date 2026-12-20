import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";
import { resolve } from "node:path";

const root = resolve(import.meta.dirname, "..");

test("main.dev technical SEO files exist and purge dead domains", () => {
  const indexHtml = readFileSync(resolve(root, "index.html"), "utf8");
  const robots = readFileSync(resolve(root, "public/robots.txt"), "utf8");
  const sitemap = readFileSync(resolve(root, "public/sitemap.xml"), "utf8");
  const shared = readFileSync(resolve(root, "src/shared/index.ts"), "utf8");
  const indexCss = readFileSync(resolve(root, "src/index.css"), "utf8");

  for (const content of [indexHtml, robots, sitemap, shared]) {
    assert.doesNotMatch(content, /quartzee\.dev/i);
    assert.doesNotMatch(content, /quartzee\.site/i);
  }

  assert.equal(existsSync(resolve(root, "public/icon.svg")), true);
  assert.equal(existsSync(resolve(root, "public/favicon.ico")), true);
  assert.equal(existsSync(resolve(root, "public/site.webmanifest")), true);

  const expectedPngs = [
    ["public/favicon-48x48.png", 48],
    ["public/favicon-96x96.png", 96],
    ["public/apple-touch-icon.png", 180],
    ["public/icon-192x192.png", 192],
    ["public/icon-512x512.png", 512],
  ];
  for (const [relPath, size] of expectedPngs) {
    const buf = readFileSync(resolve(root, relPath));
    assert.equal(buf.subarray(0, 8).toString("hex"), "89504e470d0a1a0a", `${relPath} must be PNG`);
    const width = buf.readUInt32BE(16);
    const height = buf.readUInt32BE(20);
    assert.equal(width, size, `${relPath} width`);
    assert.equal(height, size, `${relPath} height`);
  }

  const manifest = JSON.parse(readFileSync(resolve(root, "public/site.webmanifest"), "utf8"));
  assert.ok(Array.isArray(manifest.icons) && manifest.icons.length >= 3);
  for (const icon of manifest.icons) {
    if (icon.sizes !== "any") {
      const [w, h] = icon.sizes.split("x");
      assert.equal(w, h, `manifest icon ${icon.src} must be square`);
    }
  }

  assert.match(indexHtml, /<link rel="canonical" href="https:\/\/platon\.best\/"\s*\/?>/);
  assert.match(indexHtml, /<link rel="icon" href="\/favicon\.ico" sizes="48x48"\s*\/?>/);
  assert.match(indexHtml, /<link rel="icon" type="image\/svg\+xml" href="\/icon\.svg"\s*\/?>/);
  assert.match(indexHtml, /<link rel="icon" type="image\/png" sizes="96x96" href="\/favicon-96x96\.png"\s*\/?>/);
  assert.match(indexHtml, /<link rel="apple-touch-icon" sizes="180x180" href="\/apple-touch-icon\.png"\s*\/?>/);
  assert.doesNotMatch(indexHtml, /<link rel="apple-touch-icon" href="\/og-image\.png"/);
  assert.match(indexHtml, /<link rel="manifest" href="\/site\.webmanifest"\s*\/?>/);
  assert.match(indexHtml, /hreflang="ru" href="https:\/\/platon\.best\/"/);
  assert.match(indexHtml, /hreflang="uk" href="https:\/\/platon\.best\/"/);
  assert.match(indexHtml, /property="og:see_also" content="https:\/\/story\.platon\.best\/"/);
  assert.match(
    indexHtml,
    /<meta\s+name="google-site-verification"\s+content="mCcUVYLHl4R15Sq60d-CidT_Qw0iedRKf1b_9HxZ7Rw"\s*\/?>/,
  );
  assert.match(indexHtml, /5\+ years of production experience/);
  assert.match(indexHtml, /5\+ годами опыта/);
  assert.doesNotMatch(indexHtml, /[34]\+\s*(?:years|года|годами)/i);
  assert.doesNotMatch(indexCss, /@import url\(/);

  assert.match(robots, /Sitemap:\s*https:\/\/platon\.best\/sitemap\.xml/);
  assert.match(robots, /User-agent:\s*Google-Extended/);
  assert.match(robots, /User-agent:\s*OAI-SearchBot/);
  assert.match(robots, /User-agent:\s*PerplexityBot/);

  assert.match(sitemap, /<loc>https:\/\/platon\.best\/<\/loc>/);
  assert.match(sitemap, /og-image\.png/);
  assert.doesNotMatch(sitemap, /<loc>https:\/\/quartzee\.dev\/<\/loc>/);
});

test("main.dev index.html JSON-LD parses cleanly and defines unified Person entity", () => {
  const indexHtml = readFileSync(resolve(root, "index.html"), "utf8");
  const match = indexHtml.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/);
  assert.ok(match, "JSON-LD script block must exist");

  const data = JSON.parse(match[1]);
  const graph = data["@graph"];
  assert.ok(Array.isArray(graph), "@graph must be an array");

  const person = graph.find((n) => n["@id"] === "https://platon.best/#person");
  assert.ok(person, "Person node with @id https://platon.best/#person must exist");
  assert.equal(person.name, "Platon Marynych");
  assert.ok(person.alternateName.includes("Платон Маринич"));
  assert.ok(person.alternateName.includes("Маринич Платон"));
  assert.ok(person.sameAs.includes("https://story.platon.best/"));
  assert.ok(
    person.homeLocation.some((loc) => loc.name === "Kyiv, Ukraine") &&
      person.homeLocation.some((loc) => loc.name === "Chisinau"),
  );

  assert.ok(graph.some((n) => n["@type"] === "ProfilePage"));
  assert.ok(graph.some((n) => n["@type"] === "WebSite"));
  assert.ok(graph.some((n) => n["@type"] === "ItemList"));
  assert.ok(graph.some((n) => n["@type"] === "FAQPage"));
});
