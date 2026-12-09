export const TRANSITION_MS = 650;
export const MAX_AUDIO_BYTES = 50 * 1024 * 1024;

export function getExportProfile(format = "9:16", mobile = false) {
  if (mobile) {
    if (format === "16:9") {
      return { width: 1280, height: 720, fps: 30, videoBitsPerSecond: 6_000_000 };
    }
    return { width: 720, height: 1280, fps: 30, videoBitsPerSecond: 5_000_000 };
  }
  if (format === "16:9") {
    return { width: 1920, height: 1080, fps: 30, videoBitsPerSecond: 12_000_000 };
  }
  return { width: 1080, height: 1920, fps: 30, videoBitsPerSecond: 10_000_000 };
}

export function getRecorderOptions(mimeType, format = "9:16") {
  const profile = getExportProfile(format);
  return {
    ...(mimeType ? { mimeType } : {}),
    videoBitsPerSecond: profile.videoBitsPerSecond,
    audioBitsPerSecond: 192_000,
  };
}

export function validateAudioFile(file) {
  if (!file || typeof file.size !== "number") {
    return { ok: false, message: "Выбери аудиофайл." };
  }
  if (file.type && !file.type.toLowerCase().startsWith("audio/")) {
    return { ok: false, message: "Этот файл не распознан как аудио. Выбери MP3, WAV, M4A или другой аудиофайл." };
  }
  if (file.size <= 0) {
    return { ok: false, message: "Аудиофайл пустой." };
  }
  if (file.size > MAX_AUDIO_BYTES) {
    return { ok: false, message: "Аудиофайл слишком большой. Максимальный размер — 50 МБ." };
  }
  return { ok: true, message: "" };
}

export function getSceneTimeline(scenes, transitionMs = TRANSITION_MS) {
  if (!Array.isArray(scenes) || scenes.length === 0) return [];
  let cursor = 0;
  return scenes.map((scene, index) => {
    const durationMs = Math.max(1, Number(scene?.duration) || 1) * 1000;
    const overlapMs = index === 0 ? 0 : Math.min(transitionMs, durationMs * 0.22);
    const startMs = Math.max(0, cursor - overlapMs);
    const endMs = cursor + durationMs;
    cursor = endMs;
    return { index, startMs, endMs, durationMs, overlapMs };
  });
}
