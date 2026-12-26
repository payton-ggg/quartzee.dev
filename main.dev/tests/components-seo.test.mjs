import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const root = resolve(import.meta.dirname, "..");

test("AnimatedTitle preserves Platon Marynych in document.title", () => {
  const src = readFileSync(resolve(root, "src/components/layout/AnimatedTitle.tsx"), "utf8");
  assert.match(src, /Platon Marynych — Full Stack Engineer/);
  assert.doesNotMatch(src, /document\.title = "quartzee ★ dev"/);
});

test("ExperienceSection renders every company with all its projects", () => {
  const src = readFileSync(resolve(root, "src/components/sections/ExperienceSection.tsx"), "utf8");
  assert.match(src, /EXPERIENCES\.map/);
  assert.match(src, /exp\.projects\.map/);
});

test("About, Contact, SkillsGraph, and App provide semantic landmarks and story.platon.best link", () => {
  const about = readFileSync(resolve(root, "src/components/sections/About.tsx"), "utf8");
  const contact = readFileSync(resolve(root, "src/components/sections/Contact.tsx"), "utf8");
  const skills = readFileSync(resolve(root, "src/components/sections/Skills.tsx"), "utf8");
  const app = readFileSync(resolve(root, "src/App.tsx"), "utf8");

  assert.match(about, /5\+ years exp/);
  assert.doesNotMatch(about, /[34]\+ years exp/);
  assert.match(about, /Платон Маринич/);
  assert.match(contact, /https:\/\/story\.platon\.best/);
  assert.match(skills, /TypeScript/);
  assert.match(app, /<main[\s>]/);
});
