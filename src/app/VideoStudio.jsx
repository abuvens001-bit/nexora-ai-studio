"use client";

import { useRef, useState } from "react";
import { getExportProfile, getRecorderOptions, validateAudioFile, TRANSITION_MS } from "../lib/video-quality.mjs";

const wait = (ms) => new Promise(resolve => setTimeout(resolve, ms));

function roundedRect(ctx, x, y, width, height, radius) {
  const r = Math.min(radius, width / 2, height / 2);
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + width, y, x + width, y + height, r);
  ctx.arcTo(x + width, y + height, x, y + height, r);
  ctx.arcTo(x, y + height, x, y, r);
  ctx.arcTo(x, y, x + width, y, r);
  ctx.closePath();
}

function wrapText(ctx, text, maxWidth) {
  const words = String(text || "").split(/\s+/);
  const lines = [];
  let line = "";
  for (const word of words) {
    const next = line ? line + " " + word : word;
    if (ctx.measureText(next).width > maxWidth && line) {
      lines.push(line);
      line = word;
    } else line = next;
  }
  if (line) lines.push(line);
  return lines;
}

function loadImage(src) {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = reject;
    image.src = src;
  });
}

export default function VideoStudio() {
  const [topic, setTopic] = useState("");
  const [plan, setPlan] = useState(null);
  const [busy, setBusy] = useState(false);
  const [imageBusy, setImageBusy] = useState(false);
  const [rendering, setRendering] = useState(false);
  const [pipelineBusy, setPipelineBusy] = useState(false);
  const [error, setError] = useState("");
  const [status, setStatus] = useState("");
  const [audioFile, setAudioFile] = useState(null);
  const [audioUrl, setAudioUrl] = useState("");
  const [videoUrl, setVideoUrl] = useState("");
  const [format, setFormat] = useState("9:16");
  const [videoType, setVideoType] = useState("short");
  const [durationSeconds, setDurationSeconds] = useState(45);
  const canvasRef = useRef(null);
  const stopRef = useRef(false);

  const scenesReady = Boolean(plan?.scenes?.length) && plan.scenes.every(scene => scene.image);

  async function createPlan() {
    if (!topic.trim() || busy) return;
    setBusy(true); setError(""); setStatus(`AI разрабатывает сценарий и раскадровку на ${durationSeconds} секунд…`);
    setPlan(null); setVideoUrl("");
    try {
      const response = await fetch("/api/video-plan", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ topic: topic.trim(), videoType, durationSeconds })
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.error || "Не удалось создать план.");
      setPlan(data.plan);
      setStatus(`План готов: ${data.plan.scenes.length} сцен, ${Math.floor(data.plan.durationSeconds / 60)} мин ${data.plan.durationSeconds % 60} сек. Теперь создай изображения.`);
      return data.plan;
    } catch (e) {
      const message = e instanceof Error ? e.message : "Неизвестная ошибка подготовки сценария.";
      setError(message);
      setStatus("");
      throw new Error(message);
    } finally {
      setBusy(false);
    }
  }

  async function createImages(targetPlan = plan) {
    if (!targetPlan || imageBusy) return null;
    setImageBusy(true); setError(""); setStatus("Создаю изображения сцен. Это может занять несколько минут…");
    const updated = { ...targetPlan, scenes: targetPlan.scenes.map(scene => ({ ...scene })) };
    setPlan(updated);
    try {
      for (let i = 0; i < updated.scenes.length; i++) {
        if (updated.scenes[i].image) {
          setStatus(`Сцена ${i + 1} из ${updated.scenes.length} уже готова — пропускаю.`);
          continue;
        }
        setStatus(`Создаю сцену ${i + 1} из ${updated.scenes.length}…`);
        const response = await fetch("/api/image", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ prompt: updated.scenes[i].visualPrompt + `, cinematic photorealism, ${format === "9:16" ? "vertical composition 9:16" : "horizontal composition 16:9"}, high detail, no text, no watermark`, aspectRatio: format })
        });
        const data = await response.json().catch(() => ({}));
        if (!response.ok) throw new Error(data.error || `Не удалось создать сцену ${i + 1}.`);
        updated.scenes[i] = { ...updated.scenes[i], image: data.image };
        setPlan({ ...updated, scenes: [...updated.scenes] });
        const hasPendingScene = updated.scenes.slice(i + 1).some(scene => !scene.image);
        if (hasPendingScene) await wait(20_500);
      }
      setStatus(`Все ${updated.scenes.length} изображения готовы. Добавь озвучку или экспортируй ролик без неё.`);
      return updated;
    } catch (e) {
      setPlan({ ...updated, scenes: [...updated.scenes] });
      setError(e.message || "Ошибка генерации изображений.");
      setStatus("Можно повторить генерацию изображений.");
      throw e;
    } finally {
      setImageBusy(false);
    }
  }

  function attachAudio(file) {
    if (audioUrl) URL.revokeObjectURL(audioUrl);
    if (file) {
      const validation = validateAudioFile(file);
      if (!validation.ok) {
        setError(validation.message);
        setAudioFile(null);
        setAudioUrl("");
        return;
      }
    }
    setError("");
    setAudioFile(file || null);
    setAudioUrl(file ? URL.createObjectURL(file) : "");
  }

  async function renderVideo(targetPlan = plan) {
    const targetScenesReady = Boolean(targetPlan?.scenes?.length) && targetPlan.scenes.every(scene => scene.image);
    if (!targetScenesReady || rendering) return false;
    if (typeof MediaRecorder === "undefined") {
      setError("Этот браузер не поддерживает запись видео. Открой NEXORA AI Studio в Chrome на Android или на компьютере.");
      return;
    }
    setRendering(true); setError(""); setVideoUrl(""); setStatus("Подготавливаю видеоряд…");
    stopRef.current = false;
    let audioContext;
    let recorder;
    let stream;
    try {
      const isConstrainedMobile = window.matchMedia("(max-width: 768px)").matches
        || (typeof navigator.deviceMemory === "number" && navigator.deviceMemory <= 4);
      const profile = getExportProfile(format, isConstrainedMobile);
      const { width, height, fps } = profile;
      const canvas = canvasRef.current;
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext("2d", { alpha: false });
      const images = await Promise.all(targetPlan.scenes.map(scene => loadImage(scene.image)));
      const canvasStream = canvas.captureStream(fps);
      const tracks = [...canvasStream.getVideoTracks()];
      let audioElement;
      if (audioFile && audioUrl) {
        audioElement = new Audio(audioUrl);
        audioElement.preload = "auto";
        await new Promise((resolve, reject) => {
          audioElement.oncanplaythrough = resolve;
          audioElement.onerror = () => reject(new Error("Не удалось прочитать аудиофайл."));
          audioElement.load();
        });
        const AudioContextClass = window.AudioContext || window.webkitAudioContext;
        if (!AudioContextClass) throw new Error("Этот браузер не поддерживает обработку аудио.");
        audioContext = new AudioContextClass();
        await audioContext.resume();
        const source = audioContext.createMediaElementSource(audioElement);
        const destination = audioContext.createMediaStreamDestination();
        const compressor = audioContext.createDynamicsCompressor();
        compressor.threshold.value = -18;
        compressor.knee.value = 18;
        compressor.ratio.value = 3;
        compressor.attack.value = 0.003;
        compressor.release.value = 0.22;
        const gain = audioContext.createGain();
        gain.gain.value = 0.9;
        source.connect(compressor);
        compressor.connect(gain);
        gain.connect(destination);
        destination.stream.getAudioTracks().forEach(track => tracks.push(track));
        gain.connect(audioContext.destination);
      }
      stream = new MediaStream(tracks);
      const mime = ["video/webm;codecs=vp9,opus", "video/webm;codecs=vp8,opus", "video/webm"].find(type => MediaRecorder.isTypeSupported(type));
      recorder = new MediaRecorder(stream, getRecorderOptions(mime, format));
      const chunks = [];
      recorder.ondataavailable = event => { if (event.data?.size) chunks.push(event.data); };
      const completed = new Promise((resolve, reject) => {
        recorder.onstop = () => resolve(new Blob(chunks, { type: recorder.mimeType || "video/webm" }));
        recorder.onerror = () => reject(new Error("Браузер не смог записать видео."));
      });
      recorder.start(1000);
      if (audioElement) await audioElement.play();

      const totalMs = targetPlan.scenes.reduce((sum, scene) => sum + scene.duration * 1000, 0);
      let elapsed = 0;
      for (let index = 0; index < targetPlan.scenes.length; index++) {
        const scene = targetPlan.scenes[index];
        const image = images[index];
        const sceneMs = scene.duration * 1000;
        const started = performance.now();
        while (performance.now() - started < sceneMs) {
          if (stopRef.current) throw new Error("Экспорт остановлен.");
          const progress = Math.min(1, (performance.now() - started) / sceneMs);
          const zoom = 1.02 + progress * 0.08;
          const imageRatio = image.width / image.height;
          const canvasRatio = width / height;
          let drawWidth, drawHeight;
          if (imageRatio > canvasRatio) { drawHeight = height * zoom; drawWidth = drawHeight * imageRatio; }
          else { drawWidth = width * zoom; drawHeight = drawWidth / imageRatio; }
          const drift = scene.motion?.includes("pan") ? (progress - 0.5) * width * 0.07 : 0;
          const x = (width - drawWidth) / 2 + drift;
          const y = (height - drawHeight) / 2;
          ctx.fillStyle = "#050914";
          ctx.fillRect(0, 0, width, height);
          ctx.save();
          ctx.filter = "brightness(0.78) contrast(1.08) saturate(1.08)";
          ctx.drawImage(image, x, y, drawWidth, drawHeight);
          ctx.restore();

          // Smooth visual handoff: crossfade into the next scene during the final frames.
          const transitionMs = Math.min(TRANSITION_MS, sceneMs * 0.22);
          if (index < images.length - 1 && sceneMs - (progress * sceneMs) < transitionMs) {
            const transitionProgress = 1 - (sceneMs - progress * sceneMs) / transitionMs;
            const nextImage = images[index + 1];
            const nextRatio = nextImage.width / nextImage.height;
            let nextWidth, nextHeight;
            if (nextRatio > canvasRatio) { nextHeight = height * 1.08; nextWidth = nextHeight * nextRatio; }
            else { nextWidth = width * 1.08; nextHeight = nextWidth / nextRatio; }
            ctx.save();
            ctx.globalAlpha = Math.max(0, Math.min(1, transitionProgress));
            ctx.drawImage(nextImage, (width - nextWidth) / 2, (height - nextHeight) / 2, nextWidth, nextHeight);
            ctx.restore();
          }

          const shade = ctx.createLinearGradient(0, height * 0.48, 0, height);
          shade.addColorStop(0, "rgba(3,8,18,0)");
          shade.addColorStop(1, "rgba(3,8,18,0.94)");
          ctx.fillStyle = shade;
          ctx.fillRect(0, 0, width, height);

          const title = scene.caption || targetPlan.title;
          ctx.textAlign = "center";
          ctx.textBaseline = "middle";
          ctx.font = `700 ${Math.round(width * 0.064)}px Arial, sans-serif`;
          ctx.lineJoin = "round";
          ctx.strokeStyle = "rgba(0,0,0,0.9)";
          ctx.lineWidth = Math.max(4, width * 0.009);
          ctx.fillStyle = "#ffffff";
          const lines = wrapText(ctx, title, width * 0.84).slice(0, 3);
          const lineHeight = width * 0.078;
          const textY = height * 0.79 - ((lines.length - 1) * lineHeight) / 2;
          lines.forEach((line, lineIndex) => {
            const yLine = textY + lineIndex * lineHeight;
            ctx.strokeText(line, width / 2, yLine);
            ctx.fillText(line, width / 2, yLine);
          });

          ctx.fillStyle = "rgba(255,255,255,0.78)";
          ctx.font = `600 ${Math.round(width * 0.022)}px Arial, sans-serif`;
          ctx.fillText("N E X O R A", width / 2, height * 0.94);
          const barWidth = width * 0.72;
          ctx.fillStyle = "rgba(255,255,255,0.25)";
          roundedRect(ctx, (width - barWidth) / 2, height * 0.965, barWidth, 7, 4);
          ctx.fill();
          ctx.fillStyle = "#8bdce8";
          roundedRect(ctx, (width - barWidth) / 2, height * 0.965, barWidth * ((elapsed + progress * sceneMs) / totalMs), 7, 4);
          ctx.fill();
          await new Promise(resolve => requestAnimationFrame(resolve));
        }
        elapsed += sceneMs;
      }
      if (audioElement) audioElement.pause();
      recorder.stop();
      const blob = await completed;
      setVideoUrl(URL.createObjectURL(blob));
      setStatus("Видео собрано. Проверь результат перед публикацией.");
      return true;
    } catch (e) {
      if (recorder && recorder.state !== "inactive") recorder.stop();
      setError(e.message || "Не удалось собрать видео.");
      setStatus("");
      return false;
    } finally {
      stream?.getTracks().forEach(track => track.stop());
      if (audioContext && audioContext.state !== "closed") await audioContext.close();
      setRendering(false);
    }
  }

  async function generateShort() {
    if (!topic.trim() || pipelineBusy || busy || imageBusy || rendering) return;
    setPipelineBusy(true);
    setError("");
    setVideoUrl("");
    try {
      setStatus("Этап 1/3 · создаю сценарий и раскадровку…");
      const generatedPlan = await createPlan();
      if (!generatedPlan) throw new Error("Не удалось создать сценарий. Исправь запрос и попробуй снова.");
      setStatus(`Этап 2/3 · создаю ${generatedPlan.scenes.length} AI-изображений…`);
      const illustratedPlan = await createImages(generatedPlan);
      if (!illustratedPlan || illustratedPlan.scenes.some(scene => !scene.image)) {
        throw new Error("Не все изображения готовы. Можно повторить создание сцен отдельно.");
      }
      setStatus(`Этап 3/3 · собираю ${videoType === "short" ? "вертикальный Shorts" : "горизонтальное длинное видео"}…`);
      const success = await renderVideo(illustratedPlan);
      if (!success) throw new Error("Видео не удалось собрать. Проверь сообщение об ошибке и повтори экспорт.");
    } catch (e) {
      setError(e.message || "Не удалось создать Shorts.");
    } finally {
      setPipelineBusy(false);
    }
  }

  function downloadVideo() {
    if (!videoUrl) return;
    const link = document.createElement("a");
    link.href = videoUrl;
    link.download = `NEXORA-${videoType === "short" ? "Short" : "Long-Video"}-${durationSeconds}s.webm`;
    document.body.appendChild(link);
    link.click();
    link.remove();
  }

  return (
    <section className="workspace video-workspace nx-video-studio">
      <div className="eyebrow">NEXORA / CREATIVE ENGINE 2.0</div>
      <h2>AI Video Studio</h2>
      <p className="muted">Создавай Shorts от 20 до 90 секунд или длинные видео от 3 до 20 минут: AI-сценарий, раскадровка, визуальные сцены и экспорт.</p>

      <label className="fieldlabel" htmlFor="nx-video-topic">ТЕМА РОЛИКА</label>
      <textarea id="nx-video-topic" value={topic} onChange={e => setTopic(e.target.value)} maxLength={1200} placeholder="Например: почему астероид Бенну может рассказать о происхождении ингредиентов жизни?" />
      <div className="video-options">
        <div><label className="fieldlabel">ТИП ВИДЕО</label><select value={videoType} onChange={e => { setVideoType(e.target.value); setDurationSeconds(e.target.value === "short" ? 45 : 300); setFormat(e.target.value === "short" ? "9:16" : "16:9"); }}><option value="short">YouTube Shorts · 20–90 секунд</option><option value="long">Длинное видео · 3–20 минут</option></select></div>
        <div><label className="fieldlabel">ДЛИТЕЛЬНОСТЬ</label><select value={durationSeconds} onChange={e => setDurationSeconds(Number(e.target.value))}>{(videoType === "short" ? [{value:20,label:"20 секунд"},{value:30,label:"30 секунд"},{value:45,label:"45 секунд"},{value:60,label:"60 секунд"},{value:90,label:"90 секунд"}] : [{value:180,label:"3 минуты"},{value:300,label:"5 минут"},{value:600,label:"10 минут"},{value:900,label:"15 минут"},{value:1200,label:"20 минут"}]).map(option => <option key={option.value} value={option.value}>{option.label}</option>)}</select></div>
      </div>
      <p className="nx-help">Система создаёт раскадровку нужной длины и собирает ролик из AI-изображений с движением камеры. Это не генерация полноценного движущегося видео нейросетью.</p>
      <button className="primary nx-generate-short" disabled={!topic.trim() || pipelineBusy || busy || imageBusy || rendering} onClick={generateShort}>
        {pipelineBusy ? "Создаю видео…" : videoType === "short" ? "▶ Создать AI Shorts" : "▶ Создать длинное AI-видео"}
      </button>
      <p className="nx-help">Автоматический процесс: сценарий → AI-изображения → сборка видеоряда. Итоговая длительность соответствует выбранной настройке; движение камеры создаётся при сборке из изображений.</p>
      <button className="nx-secondary nx-manual-plan" disabled={!topic.trim() || busy || pipelineBusy} onClick={createPlan}>{busy ? "Разрабатываю…" : "Создать только сценарий вручную"}</button>

      {error && <div className="errorbox" role="alert">{error}</div>}
      {status && <div className="nx-status" aria-live="polite">{status}</div>}

      {plan && <>
        <div className="nx-plan">
          <div className="eyebrow">STORYBOARD</div>
          <h3>{plan.title || "Новый ролик"}</h3>
          <div className="nx-hook">{plan.hook}</div>
          <label className="fieldlabel">ТЕКСТ ДИКТОРА</label>
          <div className="nx-voiceover">{plan.voiceover}</div>
          <div className="nx-audio-direction"><b>ПОДАЧА ДИКТОРА</b><p>{plan.voiceDirection || "Естественный энергичный темп, чёткая дикция."}</p></div>
          <button className="nx-secondary" onClick={() => navigator.clipboard?.writeText(plan.voiceover || "")}>Копировать озвучку</button>
          <div className="nx-scenes">
            {plan.scenes.map((scene, index) => <article className="nx-scene" key={scene.id}>
              <div className="nx-scene-head"><b>СЦЕНА {String(index + 1).padStart(2,"0")}</b><span>{scene.duration} сек.</span></div>
              {scene.image ? <img src={scene.image} alt={scene.caption} /> : <div className="nx-scene-empty">Изображение ещё не создано</div>}
              <h4>{scene.caption}</h4>
              <p>{scene.narration}</p>
              <div className="nx-audio-direction"><b>ЗВУК СЦЕНЫ</b><p>{scene.audioCue || "Тихий атмосферный фон."}</p></div>
              <small>{scene.visualPrompt}</small>
            </article>)}
          </div>
          <label className="fieldlabel" htmlFor="nx-audio">ОЗВУЧКА (НЕОБЯЗАТЕЛЬНО)</label>
          <input id="nx-audio" className="nx-audio-input" type="file" accept="audio/*" onChange={e => attachAudio(e.target.files?.[0] || null)} />
          <p className="nx-help">Для длинных видео может потребоваться много сцен. Генерация каждого изображения ограничена защитным лимитом, поэтому подготовка визуалов может занять несколько минут. Сценарий включает дикторский текст, но голос попадёт в экспорт только после загрузки аудиозаписи MP3, WAV или M4A.</p>
          <div className="nx-actions">
            <button className="primary" disabled={imageBusy || pipelineBusy} onClick={createImages}>{imageBusy ? "Создаю сцены…" : scenesReady ? `Пересоздать ${plan.scenes.length} изображений` : `② Создать ${plan.scenes.length} AI-изображений`}</button>
            <button className="primary" disabled={!scenesReady || rendering || pipelineBusy} onClick={renderVideo}>{rendering ? "Собираю видео…" : "③ Собрать видео"}</button>
          </div>
          {rendering && <button className="nx-stop" onClick={() => { stopRef.current = true; }}>Остановить экспорт</button>}
          {videoUrl && <div className="nx-export">
            <video src={videoUrl} controls playsInline />
            <button className="primary" onClick={downloadVideo}>Скачать готовое видео (.webm)</button>
            <p className="nx-help">Для MP4 открой файл в CapCut и экспортируй в 1080p. Экспорт здесь: Full HD, 30 FPS, плавное затемнение между сценами и обработка уровня голоса. На некоторых телефонах браузер может сохранить WebM вместо MP4.</p>
          </div>}
          {Array.isArray(plan.factCheck) && plan.factCheck.length > 0 && <div className="nx-factcheck"><b>ПЕРЕД ПУБЛИКАЦИЕЙ ПРОВЕРЬ</b><ul>{plan.factCheck.map((item, index) => <li key={index}>{item}</li>)}</ul></div>}
        </div>
      </>}
      <canvas ref={canvasRef} className="nx-render-canvas" aria-hidden="true" />
    </section>
  );
}
