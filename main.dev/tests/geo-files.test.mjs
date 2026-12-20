import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const repoRoot = resolve(import.meta.dirname, "../..");

test("llms.txt and llms-full.txt exist on both domains with complete bilingual identity", () => {
  const files = [
    "main.dev/public/llms.txt",
    "main.dev/public/llms-full.txt",
    "story/public/llms.txt",
    "story/public/llms-full.txt",
  ].map((p) => readFileSync(resolve(repoRoot, p), "utf8"));

  for (const content of files) {
    assert.match(content, /^# /);
    assert.match(content, /Platon Marynych/);
    assert.match(content, /Платон Маринич/);
    assert.match(content, /Маринич Платон/);
    assert.match(content, /https:\/\/platon\.best/);
    assert.match(content, /https:\/\/story\.platon\.best/);
    assert.match(content, /https:\/\/github\.com\/payton-ggg/);
    assert.doesNotMatch(content, /quartzee\.dev/i);
    assert.doesNotMatch(content, /quartzee\.site/i);
  }
  const mainLlms = readFileSync(resolve(repoRoot, "main.dev/public/llms.txt"), "utf8");
  const mainLlmsFull = readFileSync(resolve(repoRoot, "main.dev/public/llms-full.txt"), "utf8");
  assert.match(mainLlms, /5\+ лет/);
  assert.doesNotMatch(mainLlms, /[34]\+\s*года/);
  assert.match(mainLlmsFull, /более 5 лет/);
  assert.doesNotMatch(mainLlmsFull, /более [34] лет/);
});
