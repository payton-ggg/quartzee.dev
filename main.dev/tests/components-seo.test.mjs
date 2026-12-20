import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const root = resolve(import.meta.dirname, "..");

test("AnimatedTitle preserves Platon Marynych in document.title", () => {
  const src = readFileSync(resolve(root, "src/components/layout/AnimatedTitle.tsx"), "utf8");
  assert.match(src, /Platon Marynych \(Платон Маринич\)/);
  assert.doesNotMatch(src, /document\.title = "quartzee ★ dev"/);
});

test("ChangingText initializes with non-empty primary phrase", () => {
  const src = readFileSync(resolve(root, "src/components/ui/ChangingText.tsx"), "utf8");
  assert.match(src, /useState\((phrases\[0\]|"Full Stack Developer)/);
  assert.match(src, /5\+ years building production-grade web systems/);
  assert.doesNotMatch(src, /[34]\+ years/);
});

test("ExperienceSection exposes inactive companies in sr-only without duplicating active company", () => {
  const src = readFileSync(resolve(root, "src/components/sections/ExperienceSection.tsx"), "utf8");
  assert.match(src, /sr-only/);
  assert.match(src, /filter\(\(_, idx\) => idx !== activeCompanyIdx\)/);
});

test("About, Contact, SkillsGraph, and App provide semantic landmarks and story.platon.best link", () => {
  const about = readFileSync(resolve(root, "src/components/sections/About.tsx"), "utf8");
  const contact = readFileSync(resolve(root, "src/components/sections/Contact.tsx"), "utf8");
  const skills = readFileSync(resolve(root, "src/components/sections/SkillsGraph.tsx"), "utf8");
  const app = readFileSync(resolve(root, "src/App.tsx"), "utf8");
  const kyivClock = readFileSync(resolve(root, "src/components/widgets/KyivClock.tsx"), "utf8");

  assert.match(about, /5\+ YEARS EXP/);
  assert.doesNotMatch(about, /[34]\+ YEARS EXP/);
  assert.match(about, /Платон Маринич/);
  assert.match(contact, /https:\/\/story\.platon\.best/);
  assert.match(skills, /sr-only/);
  assert.match(app, /<main[\s>]/);
  assert.match(kyivClock, /\[KISHINEV\]/);
});
