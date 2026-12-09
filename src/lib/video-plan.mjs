export function normalizeVideoPlan(input, targetSeconds = 45) {
  if (!input || typeof input !== "object" || Array.isArray(input)) return null;
  const title = typeof input.title === "string" ? input.title.trim().slice(0, 100) : "";
  const hook = typeof input.hook === "string" ? input.hook.trim().slice(0, 180) : "";
  const voiceover = typeof input.voiceover === "string" ? input.voiceover.trim().slice(0, 25000) : "";
  const voiceDirection = typeof input.voiceDirection === "string" ? input.voiceDirection.trim().slice(0, 500) : "Естественный энергичный темп, чёткая дикция, короткие паузы после ключевых фактов.";
  if (!title || !hook || !voiceover || !Array.isArray(input.scenes) || input.scenes.length < 3 || input.scenes.length > 40) return null;

  const scenes = [];
  for (const [index, scene] of input.scenes.entries()) {
    if (!scene || typeof scene !== "object" || Array.isArray(scene)) return null;
    const visualPrompt = typeof scene.visualPrompt === "string" ? scene.visualPrompt.trim().slice(0, 1800) : "";
    const caption = typeof scene.caption === "string" ? scene.caption.trim().slice(0, 90) : "";
    const narration = typeof scene.narration === "string" ? scene.narration.trim().slice(0, 1200) : "";
    if (!visualPrompt || !caption || !narration) return null;
    const numericDuration = Number(scene.duration);
    const duration = Number.isFinite(numericDuration) ? Math.min(60, Math.max(6, numericDuration)) : 30;
    scenes.push({
      id: index + 1, duration, narration, caption, visualPrompt,
      motion: typeof scene.motion === "string" ? scene.motion.slice(0, 80) : "slow push in",
      audioCue: typeof scene.audioCue === "string" ? scene.audioCue.trim().slice(0, 240) : "Тихий атмосферный фон, без резких звуков."
    });
  }
  const factCheck = Array.isArray(input.factCheck)
    ? input.factCheck.filter(item => typeof item === "string").slice(0, 8).map(item => item.trim().slice(0, 300)).filter(Boolean)
    : [];
  const requested = Math.max(20, Math.min(1200, Number(targetSeconds) || 45));
  const rawTotal = scenes.reduce((sum, scene) => sum + scene.duration, 0);
  const scale = requested / rawTotal;
  let remaining = requested;
  const timedScenes = scenes.map((scene, index) => {
    const scenesLeft = scenes.length - index - 1;
    const desired = Math.round(scene.duration * scale);
    const duration = index === scenes.length - 1 ? remaining : Math.max(1, Math.min(remaining - scenesLeft, desired));
    remaining -= duration;
    return { ...scene, duration };
  });
  return { title, hook, voiceover, voiceDirection, scenes: timedScenes, factCheck, durationSeconds: requested };
}

export function parseVideoPlan(rawText, targetSeconds = 45) {
  if (typeof rawText !== "string" || !rawText.trim()) return null;
  const cleaned = rawText.replace(/^\uFEFF/, "").replace(/^\s*```(?:json)?\s*/i, "").replace(/\s*```\s*$/, "").trim();
  const start = cleaned.indexOf("{");
  const end = cleaned.lastIndexOf("}");
  if (start < 0 || end <= start) return null;
  try { return normalizeVideoPlan(JSON.parse(cleaned.slice(start, end + 1)), targetSeconds); }
  catch { return null; }
}

export function extractProviderText(payload) {
  if (!payload || typeof payload !== "object") return "";
  const result = payload.result && typeof payload.result === "object" ? payload.result : payload;
  const candidates = [
    result.response,
    result.output_text,
    result.generated_text,
    result.text,
    result.content,
    result.choices?.[0]?.message?.content,
    result.choices?.[0]?.text,
    payload.choices?.[0]?.message?.content,
    payload.choices?.[0]?.text,
  ];
  for (const candidate of candidates) {
    if (typeof candidate === "string" && candidate.trim()) return candidate.trim();
    if (Array.isArray(candidate)) {
      const text = candidate.map(part => typeof part === "string" ? part : part?.text)
        .filter(value => typeof value === "string" && value.trim()).join("\n").trim();
      if (text) return text;
    }
    if (candidate && typeof candidate === "object" && typeof candidate.text === "string" && candidate.text.trim()) {
      return candidate.text.trim();
    }
  }
  return "";
}
