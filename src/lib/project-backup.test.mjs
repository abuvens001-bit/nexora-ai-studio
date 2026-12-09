import test from "node:test";
import assert from "node:assert/strict";
import { createProjectBackup, mergeProjectBackup } from "./project-backup.mjs";

test("creates a versioned backup envelope", () => {
  const backup = createProjectBackup([{ id: 1, title: "Demo", text: "Text" }], "2026-12-09T00:00:00.000Z");
  assert.equal(backup.format, "nexora-ai-studio-projects");
  assert.equal(backup.version, 1);
  assert.equal(backup.projects.length, 1);
});

test("imports valid projects and ignores duplicate IDs", () => {
  const existing = [{ id: 1, title: "Already here", text: "Old" }];
  const raw = JSON.stringify({ projects: [
    { id: 1, title: "Duplicate", text: "Ignored" },
    { id: 2, title: "New", prompt: "Topic", text: "Script", mode: "script" }
  ] });
  const result = mergeProjectBackup(raw, existing);
  assert.equal(result.importedCount, 1);
  assert.equal(result.projects.length, 2);
  assert.equal(result.projects[1].title, "New");
});

test("rejects invalid JSON, oversized files and malformed project lists", () => {
  assert.throws(() => mergeProjectBackup("{"));
  assert.throws(() => mergeProjectBackup("x".repeat(10 * 1024 * 1024 + 1)));
  assert.throws(() => mergeProjectBackup(JSON.stringify({ projects: "not a list" })));
});

test("sanitizes imported fields and skips empty projects", () => {
  const result = mergeProjectBackup(JSON.stringify({ projects: [
    { id: "x", title: "X".repeat(200), text: "Script", mode: "unknown" },
    { id: "y", text: "   " }
  ] }));
  assert.equal(result.importedCount, 1);
  assert.equal(result.projects[0].title.length, 100);
  assert.equal(result.projects[0].mode, "general");
});
