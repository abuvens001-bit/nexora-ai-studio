import test from "node:test";
import assert from "node:assert/strict";
import { normalizeVideoPlan, parseVideoPlan } from "./video-plan.mjs";

const validPlan = {
  title: "Почему Луна кажется серой?",
  hook: "Посмотри внимательнее на Луну.",
  voiceover: "Лунная поверхность покрыта пылью и породами.",
  scenes: [1, 2, 3].map(id => ({
    id, duration: 9, narration: "Фрагмент дикторского текста.",
    caption: "Лунная поверхность",
    visualPrompt: "Photorealistic cinematic Moon surface, vertical composition."
  })),
  factCheck: ["Проверить научные данные."]
};

test("normalizes a valid three-scene plan", () => {
  const result = normalizeVideoPlan(validPlan);
  assert.equal(result.scenes.length, 3);
  assert.deepEqual(result.scenes.map(scene => scene.id), [1, 2, 3]);
  assert.equal(result.factCheck.length, 1);
});

test("rejects missing required text and incorrect scene count", () => {
  assert.equal(normalizeVideoPlan({ ...validPlan, hook: "" }), null);
  assert.equal(normalizeVideoPlan({ ...validPlan, scenes: validPlan.scenes.slice(0, 2) }), null);
});

test("clamps scene duration and limits generated text lengths", () => {
  const input = structuredClone(validPlan);
  input.scenes[0].duration = 99;
  input.scenes[0].caption = "x".repeat(200);
  const result = normalizeVideoPlan(input);
  assert.equal(result.scenes[0].duration, 12);
  assert.equal(result.scenes[0].caption.length, 90);
});

test("parses JSON wrapped in a markdown code fence", () => {
  const result = parseVideoPlan("```json\n" + JSON.stringify(validPlan) + "\n```");
  assert.equal(result.title, validPlan.title);
});

test("rejects malformed JSON and non-JSON text", () => {
  assert.equal(parseVideoPlan("not json"), null);
  assert.equal(parseVideoPlan("{broken}"), null);
});
