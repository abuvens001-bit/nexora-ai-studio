import test from "node:test";
import assert from "node:assert/strict";
import { extractProviderText, normalizeVideoPlan, parseVideoPlan } from "./video-plan.mjs";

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
  assert.equal(result.scenes.reduce((sum, scene) => sum + scene.duration, 0), 45);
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
  assert.equal(result.scenes[0].duration, 35);
  assert.equal(result.scenes[0].caption.length, 90);
});

test("parses JSON wrapped in a markdown code fence", () => {
  const result = parseVideoPlan("```json\n" + JSON.stringify(validPlan) + "\n```");
  assert.equal(result.title, validPlan.title);
});

test("supports the minimum twenty-second Shorts duration", () => {
  const result = normalizeVideoPlan(validPlan, 20);
  assert.equal(result.scenes.reduce((sum, scene) => sum + scene.duration, 0), 20);
});

test("supports a twenty-minute long-form plan", () => {
  const longPlan = { ...validPlan, scenes: Array.from({ length: 27 }, (_, index) => ({ ...validPlan.scenes[index % 3], id: index + 1, duration: 40 })) };
  const result = normalizeVideoPlan(longPlan, 1200);
  assert.equal(result.scenes.length, 27);
  assert.equal(result.scenes.reduce((sum, scene) => sum + scene.duration, 0), 1200);
});

test("rejects malformed JSON and non-JSON text", () => {
  assert.equal(parseVideoPlan("not json"), null);
  assert.equal(parseVideoPlan("{broken}"), null);
});

test("extracts standard Cloudflare Workers AI response text", () => {
  assert.equal(extractProviderText({ result: { response: '{"title":"x"}' } }), '{"title":"x"}');
});

test("extracts OpenAI-compatible choices response text", () => {
  assert.equal(extractProviderText({ result: { choices: [{ message: { content: "  plan  " } }] } }), "plan");
});

test("extracts text from multipart content arrays", () => {
  assert.equal(extractProviderText({ result: { content: [{ type: "text", text: "part one" }, { type: "text", text: "part two" }] } }), "part one\npart two");
});

test("returns empty string for empty or unsupported provider payloads", () => {
  assert.equal(extractProviderText({ result: { response: "" } }), "");
  assert.equal(extractProviderText(null), "");
});
