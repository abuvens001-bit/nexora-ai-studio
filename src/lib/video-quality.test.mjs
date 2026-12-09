import test from "node:test";
import assert from "node:assert/strict";
import {
  getExportProfile,
  getRecorderOptions,
  getSceneTimeline,
  validateAudioFile,
  MAX_AUDIO_BYTES,
  TRANSITION_MS,
} from "./video-quality.mjs";

test("vertical export uses Full HD portrait settings", () => {
  assert.deepEqual(getExportProfile("9:16"), {
    width: 1080, height: 1920, fps: 30, videoBitsPerSecond: 10_000_000,
  });
});

test("mobile portrait export uses a memory-friendly HD profile", () => {
  assert.deepEqual(getExportProfile("9:16", true), {
    width: 720, height: 1280, fps: 30, videoBitsPerSecond: 5_000_000,
  });
});

test("mobile landscape export uses a memory-friendly HD profile", () => {
  assert.deepEqual(getExportProfile("16:9", true), {
    width: 1280, height: 720, fps: 30, videoBitsPerSecond: 6_000_000,
  });
});

test("landscape export uses Full HD landscape settings", () => {
  assert.deepEqual(getExportProfile("16:9"), {
    width: 1920, height: 1080, fps: 30, videoBitsPerSecond: 12_000_000,
  });
});

test("recorder options include compatible audio bitrate", () => {
  const options = getRecorderOptions("video/webm;codecs=vp9,opus");
  assert.equal(options.mimeType, "video/webm;codecs=vp9,opus");
  assert.equal(options.videoBitsPerSecond, 10_000_000);
  assert.equal(options.audioBitsPerSecond, 192_000);
});

test("audio validation rejects wrong type, empty and oversized files", () => {
  assert.equal(validateAudioFile({ size: 10, type: "image/png" }).ok, false);
  assert.equal(validateAudioFile({ size: 0, type: "audio/mpeg" }).ok, false);
  assert.equal(validateAudioFile({ size: MAX_AUDIO_BYTES + 1, type: "audio/mpeg" }).ok, false);
  assert.equal(validateAudioFile({ size: 100, type: "audio/mpeg" }).ok, true);
});

test("scene timeline overlaps consecutive scenes for smooth transitions", () => {
  const timeline = getSceneTimeline([{ duration: 8 }, { duration: 8 }, { duration: 8 }]);
  assert.equal(timeline.length, 3);
  assert.equal(timeline[1].startMs, 8000 - TRANSITION_MS);
  assert.equal(timeline[2].startMs, 16000 - TRANSITION_MS);
});
