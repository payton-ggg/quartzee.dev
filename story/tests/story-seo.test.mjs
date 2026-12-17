import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const root = resolve(import.meta.dirname, "..");

test("story content and metadata include full bilingual name and unified entity links", () => {
  const storyTs = readFileSync(resolve(root, "src/content/story.ts"), "utf8");
  const layoutTsx = readFileSync(resolve(root, "src/app/layout.tsx"), "utf8");
  const pageTsx = readFileSync(resolve(root, "src/app/page.tsx"), "utf8");
  const ogTsx = readFileSync(resolve(root, "src/app/opengraph-image.tsx"), "utf8");
  const robotsTs = readFileSync(resolve(root, "src/app/robots.ts"), "utf8");

  assert.match(storyTs, /Platon Marynych/);
  assert.match(storyTs, /Платон Маринич/);
  assert.match(storyTs, /Маринич Платон/);
  assert.match(storyTs, /personId:\s*"https:\/\/platon\.best\/#person"/);
  assert.doesNotMatch(storyTs, /quartzee\.dev/i);

  assert.match(layoutTsx, /alternateLocale/);
  assert.match(layoutTsx, /creator:\s*"@quartzee"/);
  assert.match(layoutTsx, /max-snippet/);
  assert.match(layoutTsx, /mCcUVYLHl4R15Sq60d-CidT_Qw0iedRKf1b_9HxZ7Rw/);

  assert.match(pageTsx, /PERSON\.personId/);
  assert.match(pageTsx, /ProfilePage/);
  assert.match(pageTsx, /BreadcrumbList/);
  assert.match(pageTsx, /<h1>[\s\S]*PERSON\.fullName[\s\S]*PERSON\.nativeName/);

  assert.match(ogTsx, /fullName|MARYNYCH/i);
  assert.match(ogTsx, /maxWidth:\s*7[0-9]{2}/);
  assert.match(robotsTs, /Google-Extended/);
  assert.match(robotsTs, /OAI-SearchBot/);
});
